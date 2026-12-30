use std::path::PathBuf;

use super::store::{
    load_prefs, load_store, persist_prefs, persist_store, substitute_vars, MockField, MockProject,
    MockResource, MockStore, ServerPrefsFile, DEFAULT_HOST, DEFAULT_PORT, EndpointRules,
};

fn temp_dir() -> PathBuf {
    let dir = std::env::temp_dir().join(format!("foxman-mock-{}", uuid::Uuid::new_v4()));
    std::fs::create_dir_all(&dir).unwrap();
    dir
}

#[test]
fn slugify_and_prefs_round_trip() {
    assert_eq!(super::slugify("Billing API"), "billing-api");
    assert_eq!(super::slugify("   "), "project");

    let dir = temp_dir();
    persist_prefs(
        &dir,
        &ServerPrefsFile {
            host: "127.0.0.1".into(),
        },
    )
    .unwrap();
    assert_eq!(load_prefs(&dir).host, "127.0.0.1");
    assert_eq!(load_prefs(&temp_dir()).host, DEFAULT_HOST);
}

#[test]
fn old_port_prefs_migrate_to_bind_host() {
    let dir = temp_dir();
    std::fs::write(dir.join("server-prefs.json"), r#"{"port":4545}"#).unwrap();
    assert_eq!(load_prefs(&dir).host, DEFAULT_HOST);
}

#[test]
fn substitute_vars_replaces_known_names() {
    let env = vec![("version".into(), "v1".into())];
    assert_eq!(substitute_vars("/{{version}}/tasks", &env), "/v1/tasks");
    assert_eq!(substitute_vars("{{ missing }}", &env), "{{ missing }}");
}

#[test]
fn store_persists_json() {
    let dir = temp_dir();
    let store = MockStore {
        projects: vec![MockProject {
            id: "p1".into(),
            name: "Billing".into(),
            slug: "billing".into(),
            description: String::new(),
            created_at: 1,
            port: DEFAULT_PORT,
            env: vec![],
            folders: vec![],
            resources: vec![MockResource {
                id: "r1".into(),
                folder_id: None,
                parent_id: None,
                name: "Tasks".into(),
                path: "tasks".into(),
                fields: vec![MockField {
                    id: "f1".into(),
                    name: "title".into(),
                    field_type: "string".into(),
                    generator: "lorem.word".into(),
                }],
                records: vec![],
                next_id: 1,
                endpoints: EndpointRules::default(),
            }],
        }],
    };
    persist_store(&dir, &store).unwrap();
    let loaded = load_store(&dir).unwrap();
    assert_eq!(loaded.projects[0].slug, "billing");
    assert_eq!(loaded.projects[0].port, DEFAULT_PORT);
    assert!(loaded.projects[0].resources[0]
        .fields
        .iter()
        .any(|field| field.name == "id"));
}
