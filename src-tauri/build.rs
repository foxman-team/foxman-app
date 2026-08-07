fn main() {
    // tauri-build only watches tauri.conf.json and capabilities, so icon edits
    // would otherwise stay baked into the previous binary.
    println!("cargo:rerun-if-changed=icons");
    tauri_build::build()
}
