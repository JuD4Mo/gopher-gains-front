use tauri::{WebviewUrl, WebviewWindowBuilder};

/// The built app is served from http://localhost:PORT inside the program.
/// Keycloak can only send the login back to http(s) addresses, and the
/// default tauri://localhost is not one on macOS and Linux.
const PORT: u16 = 4300;

/// Opens the Angular app in a native window. Shared by desktop and, later, mobile.
#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_localhost::Builder::new(PORT).build())
        .setup(|app| {
            // `tauri dev` loads the dev server (devUrl); a built app uses the local server.
            let url = if tauri::is_dev() {
                WebviewUrl::App(Default::default())
            } else {
                WebviewUrl::External(format!("http://localhost:{PORT}").parse()?)
            };
            WebviewWindowBuilder::new(app, "main", url)
                .title("Gopher Gains")
                .inner_size(1280.0, 820.0)
                .min_inner_size(360.0, 600.0)
                .build()?;
            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("error while running Gopher Gains");
}
