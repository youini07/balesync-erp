package com.balesync.field

import android.annotation.SuppressLint
import android.content.Context
import android.graphics.Color
import android.net.http.SslError
import android.os.Bundle
import android.os.SystemClock
import android.text.InputType
import android.view.Gravity
import android.view.View
import android.view.ViewGroup
import android.view.WindowManager
import android.webkit.CookieManager
import android.webkit.SslErrorHandler
import android.webkit.WebChromeClient
import android.webkit.WebResourceError
import android.webkit.WebResourceRequest
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.Button
import android.widget.CheckBox
import android.widget.EditText
import android.widget.FrameLayout
import android.widget.LinearLayout
import android.widget.TextView
import android.widget.Toast
import androidx.activity.OnBackPressedCallback
import androidx.appcompat.app.AlertDialog
import androidx.appcompat.app.AppCompatActivity
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat
import androidx.core.view.WindowInsetsControllerCompat
import org.json.JSONObject

/**
 * BaleSync ERP 현장 태블릿 전용 키오스크 액티비티
 * - 완전 전체화면(Immersive) + 화면 꺼짐 방지(FLAG_KEEP_SCREEN_ON)
 * - 뒤로가기 2연타 종료 가드 (장갑 착용 오터치 방지)
 * - 우측 상단 모서리 5연타 시 숨김 관리자 설정(서버 주소 / 선택형 저울 브릿지) 오픈
 */
class MainActivity : AppCompatActivity() {

    private lateinit var webView: WebView
    private lateinit var errorOverlay: LinearLayout
    private lateinit var errorMessageText: TextView

    private val prefs by lazy {
        getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
    }

    private val scaleBridge = ScaleTcpBridge { rawLine ->
        runOnUiThread {
            // JSONObject.quote로 따옴표·제어문자를 안전하게 이스케이프해 WebView에 전달
            val quoted = JSONObject.quote(rawLine)
            webView.evaluateJavascript(
                "window.__balesyncNativeScalePacket && window.__balesyncNativeScalePacket($quoted);",
                null
            )
        }
    }

    private var lastBackPressAt = 0L
    private var adminTapCount = 0
    private var lastAdminTapAt = 0L

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)

        // 작업 중 태블릿 화면이 자동으로 꺼지지 않도록 고정
        window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
        applyImmersiveFullscreen()

        val root = FrameLayout(this).apply {
            setBackgroundColor(Color.parseColor("#0B0E17"))
            layoutParams = ViewGroup.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.MATCH_PARENT
            )
        }

        webView = WebView(this).apply {
            layoutParams = FrameLayout.LayoutParams(
                FrameLayout.LayoutParams.MATCH_PARENT,
                FrameLayout.LayoutParams.MATCH_PARENT
            )
            setBackgroundColor(Color.parseColor("#0B0E17"))
            settings.apply {
                javaScriptEnabled = true
                domStorageEnabled = true
                databaseEnabled = true
                cacheMode = WebSettings.LOAD_DEFAULT
                mediaPlaybackRequiresUserGesture = false
                useWideViewPort = true
                loadWithOverviewMode = true
                builtInZoomControls = false
                displayZoomControls = false
                mixedContentMode = WebSettings.MIXED_CONTENT_COMPATIBILITY_MODE
            }
            CookieManager.getInstance().setAcceptCookie(true)
            CookieManager.getInstance().setAcceptThirdPartyCookies(this, true)

            webChromeClient = WebChromeClient()
            webViewClient = object : WebViewClient() {
                override fun onPageFinished(view: WebView?, url: String?) {
                    super.onPageFinished(view, url)
                    errorOverlay.visibility = View.GONE
                }

                override fun onReceivedError(
                    view: WebView?,
                    request: WebResourceRequest?,
                    error: WebResourceError?
                ) {
                    super.onReceivedError(view, request, error)
                    if (request?.isForMainFrame == true) {
                        val desc = error?.description?.toString() ?: "네트워크 오류"
                        showOfflineOverlay("서버에 연결할 수 없습니다.\nWi-Fi 또는 인터넷 상태를 확인해 주세요.\n($desc)")
                    }
                }

                override fun onReceivedSslError(
                    view: WebView?,
                    handler: SslErrorHandler?,
                    error: SslError?
                ) {
                    handler?.cancel()
                    showOfflineOverlay("보안 연결(HTTPS) 인증서 오류가 발생했습니다.\n서버 주소를 확인해 주세요.")
                }
            }
        }
        root.addView(webView)

        // 네트워크 끊김 시 복구 오버레이
        errorOverlay = createErrorOverlay()
        root.addView(errorOverlay)

        // 숨김 관리자 설정 트리거 (우측 상단 투명 영역 5회 연속 탭)
        val density = resources.displayMetrics.density
        val cornerSize = (56 * density).toInt()
        val adminHotspot = View(this).apply {
            layoutParams = FrameLayout.LayoutParams(cornerSize, cornerSize).apply {
                gravity = Gravity.TOP or Gravity.END
            }
            setBackgroundColor(Color.TRANSPARENT)
            setOnClickListener { handleAdminCornerTap() }
        }
        root.addView(adminHotspot)

        setContentView(root)

        // 뒤로가기 실수 방지: 2초 내 2회 연속 눌러야 종료
        onBackPressedDispatcher.addCallback(this, object : OnBackPressedCallback(true) {
            override fun handleOnBackPressed() {
                if (webView.canGoBack()) {
                    webView.goBack()
                    return
                }
                val now = SystemClock.elapsedRealtime()
                if (now - lastBackPressAt < 2_000L) {
                    finish()
                } else {
                    lastBackPressAt = now
                    Toast.makeText(
                        this@MainActivity,
                        "한 번 더 누르면 BaleSync 앱을 종료합니다 (Press again to exit)",
                        Toast.LENGTH_SHORT
                    ).show()
                }
            }
        })

        loadFieldApp()
        syncScaleBridgeState()
    }

    override fun onWindowFocusChanged(hasFocus: Boolean) {
        super.onWindowFocusChanged(hasFocus)
        if (hasFocus) {
            applyImmersiveFullscreen()
        }
    }

    override fun onDestroy() {
        scaleBridge.stop()
        webView.destroy()
        super.onDestroy()
    }

    private fun applyImmersiveFullscreen() {
        WindowCompat.setDecorFitsSystemWindows(window, false)
        val controller = WindowInsetsControllerCompat(window, window.decorView)
        controller.systemBarsBehavior =
            WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE
        controller.hide(WindowInsetsCompat.Type.systemBars())
    }

    private fun getBaseServerUrl(): String {
        val saved = prefs.getString(KEY_SERVER_URL, null)?.trim()
        val raw = if (!saved.isNullOrEmpty()) saved else BuildConfig.DEFAULT_SERVER_URL
        return raw.trimEnd('/')
    }

    private fun loadFieldApp() {
        errorOverlay.visibility = View.GONE
        val target = "${getBaseServerUrl()}/field"
        webView.loadUrl(target)
    }

    private fun syncScaleBridgeState() {
        val enabled = prefs.getBoolean(KEY_SCALE_ENABLED, false)
        val host = prefs.getString(KEY_SCALE_HOST, "") ?: ""
        val port = prefs.getInt(KEY_SCALE_PORT, 8899)
        if (enabled && host.isNotBlank()) {
            scaleBridge.start(host, port)
        } else {
            scaleBridge.stop()
        }
    }

    private fun handleAdminCornerTap() {
        val now = SystemClock.elapsedRealtime()
        if (now - lastAdminTapAt > 1_500L) {
            adminTapCount = 0
        }
        lastAdminTapAt = now
        adminTapCount += 1
        if (adminTapCount >= 5) {
            adminTapCount = 0
            openAdminSettingsDialog()
        }
    }

    private fun showOfflineOverlay(message: String) {
        errorMessageText.text = message
        errorOverlay.visibility = View.VISIBLE
    }

    private fun createErrorOverlay(): LinearLayout {
        val density = resources.displayMetrics.density
        val pad = (28 * density).toInt()
        return LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            gravity = Gravity.CENTER
            setBackgroundColor(Color.parseColor("#F00B0E17"))
            setPadding(pad, pad, pad, pad)
            visibility = View.GONE
            layoutParams = FrameLayout.LayoutParams(
                FrameLayout.LayoutParams.MATCH_PARENT,
                FrameLayout.LayoutParams.MATCH_PARENT
            )

            val title = TextView(context).apply {
                text = "BaleSync Field · 연결 대기 (Offline)"
                textSize = 20f
                setTextColor(Color.WHITE)
                gravity = Gravity.CENTER
            }
            addView(title)

            errorMessageText = TextView(context).apply {
                text = "서버에 연결하는 중 문제가 발생했습니다."
                textSize = 14f
                setTextColor(Color.parseColor("#CBD5E1"))
                gravity = Gravity.CENTER
                setPadding(0, (14 * density).toInt(), 0, (24 * density).toInt())
            }
            addView(errorMessageText)

            val retryBtn = Button(context).apply {
                text = "다시 연결 (Retry)"
                setOnClickListener { loadFieldApp() }
            }
            addView(retryBtn)

            val settingsBtn = Button(context).apply {
                text = "서버 주소 설정 (Admin Settings)"
                setOnClickListener { openAdminSettingsDialog() }
            }
            addView(settingsBtn)
        }
    }

    private fun openAdminSettingsDialog() {
        val density = resources.displayMetrics.density
        val pad = (20 * density).toInt()

        val container = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(pad, pad, pad, pad)
        }

        val urlLabel = TextView(this).apply {
            text = "BaleSync 웹 서버 주소 (Server URL)"
            textSize = 12f
        }
        val urlInput = EditText(this).apply {
            inputType = InputType.TYPE_TEXT_VARIATION_URI
            setText(getBaseServerUrl())
            hint = "https://your-app.up.railway.app"
        }

        val scaleToggle = CheckBox(this).apply {
            text = "선택형 Wi-Fi 저울(USR-W610) 직통 연결 사용 (기본 OFF)"
            isChecked = prefs.getBoolean(KEY_SCALE_ENABLED, false)
        }

        val hostInput = EditText(this).apply {
            hint = "USR-W610 IP (예: 172.30.1.201)"
            setText(prefs.getString(KEY_SCALE_HOST, ""))
        }

        val portInput = EditText(this).apply {
            inputType = InputType.TYPE_CLASS_NUMBER
            hint = "TCP 포트 (기본 8899)"
            setText(prefs.getInt(KEY_SCALE_PORT, 8899).toString())
        }

        container.addView(urlLabel)
        container.addView(urlInput)
        container.addView(scaleToggle)
        container.addView(hostInput)
        container.addView(portInput)

        AlertDialog.Builder(this)
            .setTitle("BaleSync 태블릿 관리자 설정")
            .setView(container)
            .setPositiveButton("저장 및 새로고침") { _, _ ->
                val nextUrl = urlInput.text.toString().trim().trimEnd('/')
                val nextHost = hostInput.text.toString().trim()
                val nextPort = portInput.text.toString().trim().toIntOrNull() ?: 8899

                prefs.edit()
                    .putString(KEY_SERVER_URL, if (nextUrl.isNotEmpty()) nextUrl else BuildConfig.DEFAULT_SERVER_URL)
                    .putBoolean(KEY_SCALE_ENABLED, scaleToggle.isChecked)
                    .putString(KEY_SCALE_HOST, nextHost)
                    .putInt(KEY_SCALE_PORT, nextPort)
                    .apply()

                syncScaleBridgeState()
                loadFieldApp()
                Toast.makeText(this, "설정이 저장되었습니다.", Toast.LENGTH_SHORT).show()
            }
            .setNeutralButton("화면 새로고침") { _, _ ->
                webView.reload()
            }
            .setNegativeButton("취소", null)
            .show()
    }

    companion object {
        private const val PREFS_NAME = "balesync_field_kiosk_prefs"
        private const val KEY_SERVER_URL = "server_url"
        private const val KEY_SCALE_ENABLED = "scale_enabled"
        private const val KEY_SCALE_HOST = "scale_host"
        private const val KEY_SCALE_PORT = "scale_port"
    }
}
