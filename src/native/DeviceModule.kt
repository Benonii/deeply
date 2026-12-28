package app.learndeeply.modules

import android.content.Context
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.WritableArray
import dev.farmjs.mobile.specs.NativeDeviceSpec
import java.security.SecureRandom

private const val STORE_NAME = "deeply"
private const val BYTE_MASK = 0xff

class DeviceModule(appContext: ReactApplicationContext) : NativeDeviceSpec(appContext) {
    private val store = appContext.getSharedPreferences(STORE_NAME, Context.MODE_PRIVATE)
    private val randomSource = SecureRandom()

    override fun readValue(key: String): String? = store.getString(key, null)

    override fun saveValue(key: String, text: String) = store.edit().putString(key, text).apply()

    override fun removeValue(key: String) = store.edit().remove(key).apply()

    override fun createRandomBytes(byteCount: Double): WritableArray {
        val randomBytes = ByteArray(byteCount.toInt()).also(randomSource::nextBytes)
        return Arguments.createArray().apply {
            randomBytes.forEach { randomByte -> pushInt(randomByte.toInt() and BYTE_MASK) }
        }
    }
}
