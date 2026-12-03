package com.balesync.field

import java.io.BufferedReader
import java.io.InputStreamReader
import java.net.InetSocketAddress
import java.net.Socket
import java.util.concurrent.atomic.AtomicBoolean

/**
 * 선택형 CAS CI-200A × USR-W610 공장 LAN 직통 TCP 수신 브릿지
 *
 * [설계 의도]
 * - 기본값은 OFF(수동 입력 기본)이며, 추후 현장에 USR-W610을 연결했을 때만 관리자 메뉴에서 켭니다.
 * - BaleSync 웹앱이 클라우드(Railway)에 올라가 있더라도, 같은 공장 Wi-Fi 안의 태블릿 APK가
 *   USR-W610(예: 172.30.1.201:8899)으로부터 무게 패킷을 직접 받아 WebView로 전달하므로
 *   공장 사무실 중계 PC를 24시간 켜둘 필요가 없습니다.
 */
class ScaleTcpBridge(
    private val onLineReceived: (String) -> Unit,
) {
    private val running = AtomicBoolean(false)
    @Volatile
    private var currentSocket: Socket? = null
    private var workerThread: Thread? = null

    fun start(host: String, port: Int) {
        stop()
        val trimmedHost = host.trim()
        if (trimmedHost.isEmpty() || port !in 1..65535) return

        running.set(true)
        workerThread = Thread {
            while (running.get()) {
                var socket: Socket? = null
                try {
                    socket = Socket()
                    currentSocket = socket
                    socket.soTimeout = 15_000
                    socket.connect(InetSocketAddress(trimmedHost, port), 5_000)

                    val reader = BufferedReader(InputStreamReader(socket.getInputStream(), Charsets.US_ASCII))
                    while (running.get()) {
                        val line = reader.readLine() ?: break
                        val cleaned = line.trim()
                        if (cleaned.isNotEmpty()) {
                            onLineReceived(cleaned)
                        }
                    }
                } catch (_: Exception) {
                    // 저울 전원 꺼짐·Wi-Fi 일시 끊김 시 크래시 없이 3초 후 자동 재연결
                } finally {
                    try {
                        socket?.close()
                    } catch (_: Exception) {
                    }
                    if (currentSocket === socket) {
                        currentSocket = null
                    }
                }

                if (running.get()) {
                    try {
                        Thread.sleep(3_000)
                    } catch (_: InterruptedException) {
                        break
                    }
                }
            }
        }.apply {
            name = "BaleSyncScaleTcpBridge"
            isDaemon = true
            start()
        }
    }

    fun stop() {
        running.set(false)
        try {
            currentSocket?.close()
        } catch (_: Exception) {
        }
        currentSocket = null
        workerThread?.interrupt()
        workerThread = null
    }
}
