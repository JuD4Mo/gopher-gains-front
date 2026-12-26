package com.gophergains.app

import android.content.Intent
import android.os.Bundle
import android.webkit.JavascriptInterface
import android.webkit.WebView
import androidx.activity.enableEdgeToEdge
import androidx.annotation.Keep
import androidx.core.content.FileProvider
import java.io.File

class MainActivity : TauriActivity() {
  override fun onCreate(savedInstanceState: Bundle?) {
    enableEdgeToEdge()
    super.onCreate(savedInstanceState)
  }

  override fun onWebViewCreate(webView: WebView) {
    webView.addJavascriptInterface(Bridge(), "GopherAndroid")
  }

  /** What the web app cannot do inside a web view. Used by core/offline/backup.ts. */
  @Keep
  inner class Bridge {
    /** Opens the phone's share menu with a text file, to keep it in Drive, send it, etc. */
    @JavascriptInterface
    fun shareFile(name: String, content: String): Boolean = try {
      val folder = File(cacheDir, "shared")
      folder.deleteRecursively()
      folder.mkdirs()
      val file = File(folder, File(name).name)
      file.writeText(content)
      val uri = FileProvider.getUriForFile(this@MainActivity, "$packageName.fileprovider", file)
      val send = Intent(Intent.ACTION_SEND)
        .setType("application/json")
        .putExtra(Intent.EXTRA_STREAM, uri)
        .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
      send.clipData = android.content.ClipData.newRawUri(name, uri)
      runOnUiThread { startActivity(Intent.createChooser(send, null)) }
      true
    } catch (e: Exception) {
      false
    }
  }
}
