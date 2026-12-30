use serde_json::Value;

use super::store::MockRecord;

#[derive(Debug, Clone, PartialEq)]
pub struct QueryResult {
    pub records: Vec<MockRecord>,
    pub total: usize,
    pub paginated: bool,
}

const RESERVED: &[&str] = &[
    "page",
    "p",
    "limit",
    "l",
    "sortBy",
    "sortby",
    "orderBy",
    "orderby",
    "order",
    "search",
    "filter",
];

pub fn apply_query(records: &[MockRecord], query: &[(String, String)]) -> QueryResult {
    let mut filtered: Vec<MockRecord> = records.to_vec();
    apply_search(&mut filtered, query);
    apply_field_filters(&mut filtered, query);
    apply_sort(&mut filtered, query);
    let total = filtered.len();
    let (records, paginated) = apply_pagination(filtered, query);
    QueryResult {
        records,
        total,
        paginated,
    }
}

fn first_value<'a>(query: &'a [(String, String)], keys: &[&str]) -> Option<&'a str> {
    for key in keys {
        if let Some((_, value)) = query.iter().find(|(name, _)| name.eq_ignore_ascii_case(key)) {
            if !value.is_empty() {
                return Some(value.as_str());
            }
        }
    }
    None
}

fn apply_search(records: &mut Vec<MockRecord>, query: &[(String, String)]) {
    let Some(needle) = first_value(query, &["search", "filter"]) else {
        return;
    };
    let needle = needle.to_lowercase();
    records.retain(|record| {
        record.values().any(|value| {
            value_to_search(value).to_lowercase().contains(&needle)
        })
    });
}

fn apply_field_filters(records: &mut Vec<MockRecord>, query: &[(String, String)]) {
    for (key, expected) in query {
        if RESERVED.iter().any(|name| name.eq_ignore_ascii_case(key)) {
            continue;
        }
        records.retain(|record| match record.get(key) {
            Some(value) => values_equal(value, expected),
            None => false,
        });
    }
}

fn apply_sort(records: &mut Vec<MockRecord>, query: &[(String, String)]) {
    let field = first_value(query, &["sortBy", "sortby", "orderBy", "orderby"]).unwrap_or("id");
    let desc = first_value(query, &["order"])
        .map(|value| value.eq_ignore_ascii_case("desc"))
        .unwrap_or(false);
    records.sort_by(|left, right| {
        let cmp = compare_values(left.get(field), right.get(field));
        if desc {
            cmp.reverse()
        } else {
            cmp
        }
    });
}

fn apply_pagination(
    records: Vec<MockRecord>,
    query: &[(String, String)],
) -> (Vec<MockRecord>, bool) {
    let page_raw = first_value(query, &["page", "p"]);
    let limit_raw = first_value(query, &["limit", "l"]);
    if page_raw.is_none() && limit_raw.is_none() {
        return (records, false);
    }
    let page = page_raw
        .and_then(|value| value.parse::<usize>().ok())
        .unwrap_or(1)
        .max(1);
    let limit = limit_raw
        .and_then(|value| value.parse::<usize>().ok())
        .unwrap_or(10)
        .max(1);
    let start = (page - 1).saturating_mul(limit);
    let slice = records.into_iter().skip(start).take(limit).collect();
    (slice, true)
}

fn value_to_search(value: &Value) -> String {
    match value {
        Value::String(text) => text.clone(),
        Value::Null => String::new(),
        other => other.to_string(),
    }
}

fn values_equal(value: &Value, expected: &str) -> bool {
    match value {
        Value::String(text) => text == expected,
        Value::Number(number) => number.to_string() == expected,
        Value::Bool(flag) => {
            flag.to_string() == expected || (expected == "1" && *flag) || (expected == "0" && !*flag)
        }
        Value::Null => expected.is_empty() || expected == "null",
        other => other.to_string() == expected,
    }
}

fn compare_values(left: Option<&Value>, right: Option<&Value>) -> std::cmp::Ordering {
    match (left, right) {
        (Some(Value::Number(a)), Some(Value::Number(b))) => a
            .as_f64()
            .partial_cmp(&b.as_f64())
            .unwrap_or(std::cmp::Ordering::Equal),
        (Some(a), Some(b)) => value_to_search(a).cmp(&value_to_search(b)),
        (Some(_), None) => std::cmp::Ordering::Less,
        (None, Some(_)) => std::cmp::Ordering::Greater,
        (None, None) => std::cmp::Ordering::Equal,
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::mock::store::record_id;
    use serde_json::json;

    fn rec(id: &str, name: &str, done: bool) -> MockRecord {
        json!({ "id": id, "name": name, "done": done })
            .as_object()
            .cloned()
            .unwrap()
    }

    #[test]
    fn paginates_with_aliases() {
        let records = vec![
            rec("1", "alpha", false),
            rec("2", "beta", true),
            rec("3", "gamma", false),
        ];
        let result = apply_query(
            &records,
            &[("p".into(), "2".into()), ("l".into(), "1".into())],
        );
        assert_eq!(result.total, 3);
        assert_eq!(result.records.len(), 1);
        assert_eq!(record_id(&result.records[0]), "2");
    }

    #[test]
    fn filters_search_and_field() {
        let records = vec![
            rec("1", "alpha", false),
            rec("2", "beta", true),
            rec("3", "alphabet", false),
        ];
        let result = apply_query(
            &records,
            &[
                ("search".into(), "alpha".into()),
                ("done".into(), "false".into()),
            ],
        );
        assert_eq!(result.total, 2);
        assert_eq!(record_id(&result.records[0]), "1");
    }

    #[test]
    fn sorts_desc() {
        let records = vec![
            rec("1", "alpha", false),
            rec("2", "beta", true),
            rec("3", "gamma", false),
        ];
        let result = apply_query(
            &records,
            &[
                ("sortBy".into(), "name".into()),
                ("order".into(), "desc".into()),
            ],
        );
        assert_eq!(record_id(&result.records[0]), "3");
    }
}
