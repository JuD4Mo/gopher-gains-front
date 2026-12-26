use tauri::{WebviewUrl, WebviewWindowBuilder};

/// On desktop the built app is served from http://localhost:PORT inside the
/// program. Keycloak can only send the login back to http(s) addresses, and
/// the default tauri://localhost is not one on macOS and Linux.
#[cfg(desktop)]
const PORT: u16 = 4300;

/// Opens the Angular app in a native window. Shared by desktop and mobile.
#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let builder = tauri::Builder::default();
    #[cfg(desktop)]
    let builder = builder.plugin(tauri_plugin_localhost::Builder::new(PORT).build());

    builder
        .setup(|app| {
            #[cfg(desktop)]
            {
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
                    // Without this macOS and Linux ignore downloads. They go to the
                    // Downloads folder: the backup of the account page.
                    .on_download(|_, _| true)
                    .build()?;
            }
            #[cfg(mobile)]
            {
                // https://tauri.localhost: a secure origin, which the login (PKCE)
                // and the ids made offline (crypto.randomUUID) need.
                WebviewWindowBuilder::new(app, "main", WebviewUrl::App(Default::default()))
                    .use_https_scheme(true)
                    .build()?;
            }
            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("error while running Gopher Gains");
}
