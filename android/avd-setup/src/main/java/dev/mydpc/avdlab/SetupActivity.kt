@file:Suppress("DEPRECATION")

package dev.mydpc.avdlab

import android.Manifest.permission.CAMERA
import android.app.admin.DevicePolicyManager
import android.app.admin.DevicePolicyManager.*
import android.content.ComponentName
import android.content.Intent
import android.content.pm.PackageManager
import android.graphics.*
import android.hardware.Camera
import android.os.Build
import android.os.Bundle
import android.provider.Settings
import android.util.Log
import android.view.TextureView
import android.view.WindowManager
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import dev.mydpc.ui.MyDpcTheme
import com.google.zxing.BinaryBitmap
import com.google.zxing.PlanarYUVLuminanceSource
import com.google.zxing.ReaderException
import com.google.zxing.common.HybridBinarizer
import com.google.zxing.qrcode.QRCodeReader
import org.json.JSONObject

// AOSP の検証用エミュレーターだけに組み込む。DPC 本体とは UID も権限も異なる。
class SetupActivity : ComponentActivity() {
    private val policy by lazy { getSystemService(DevicePolicyManager::class.java) }
    private val admin = ComponentName("dev.mydpc", "dev.mydpc.AdminReceiver")
    private val owner get() = policy.isDeviceOwnerApp(admin.packageName)
    private var camera: Camera? = null
    private var page by mutableStateOf<SetupPage>(SetupPage.Welcome)
    private val permission = registerForActivityResult(ActivityResultContracts.RequestPermission()) {
        if (it) scan() else errorPage(getString(R.string.camera_permission))
    }
    private val provisionDevice = registerForActivityResult(ActivityResultContracts.StartActivityForResult()) {
        handleResult(PROVISION, it.resultCode)
    }
    private val finalizeDevice = registerForActivityResult(ActivityResultContracts.StartActivityForResult()) {
        handleResult(FINALIZE, it.resultCode)
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        if (Build.TYPE != "userdebug" || Build.HARDWARE != "ranchu" ||
            !Build.PRODUCT.startsWith("sdk_phone") || Build.VERSION.SDK_INT != 36 ||
            checkSelfPermission(DISPATCH) != PackageManager.PERMISSION_GRANTED
        ) {
            disableEntry()
            finish()
            return
        }
        window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
        enableEdgeToEdge()
        welcome()
        setContent {
            MyDpcTheme {
                SetupScreen(page, ::scan, ::attachCamera, ::finalizeOwner, ::welcome)
            }
        }
    }

    private fun welcome() {
        stopCamera()
        page = if (owner) SetupPage.Registered else SetupPage.Welcome
    }

    private fun provision(raw: String) {
        stopCamera()
        runCatching {
            val data = JSONObject(raw)
            val name = data.getString(EXTRA_PROVISIONING_DEVICE_ADMIN_COMPONENT_NAME)
            val url = data.getString(EXTRA_PROVISIONING_DEVICE_ADMIN_PACKAGE_DOWNLOAD_LOCATION)
            val hash = data.getString(EXTRA_PROVISIONING_DEVICE_ADMIN_PACKAGE_CHECKSUM)
            require(ComponentName.unflattenFromString(name) == admin &&
                url == "https://10.0.2.2:${BuildConfig.LAB_PORT}/mydpc.apk" && hash == BuildConfig.DPC_CHECKSUM
            ) { getString(R.string.invalid_qr) }

            // JSON のキーを一括転送せず、OS が要求する型に変換する。
            val request = Intent("android.app.action.PROVISION_MANAGED_DEVICE_FROM_TRUSTED_SOURCE")
                .setPackage(MP)
                .putExtra(EXTRA_PROVISIONING_DEVICE_ADMIN_COMPONENT_NAME, admin)
                .putExtra(EXTRA_PROVISIONING_DEVICE_ADMIN_PACKAGE_DOWNLOAD_LOCATION, url)
                .putExtra(EXTRA_PROVISIONING_DEVICE_ADMIN_PACKAGE_CHECKSUM, hash)
                .putExtra("android.app.extra.PROVISIONING_TRIGGER", 2) // QR_CODE
                .putExtra(EXTRA_PROVISIONING_ALLOW_OFFLINE, true)
                .putExtra(EXTRA_PROVISIONING_LEAVE_ALL_SYSTEM_APPS_ENABLED, true)
                .putExtra("firstRun", true)
            Log.i(TAG, "QR accepted, launching ManagedProvisioning")
            page = SetupPage.Waiting
            provisionDevice.launch(request)
        }.onFailure { errorPage(it.message.orEmpty()) }
    }

    private fun finalizeOwner() {
        val request = Intent("android.app.action.PROVISION_FINALIZATION")
            .setPackage(MP).putExtra("firstRun", true)
        page = SetupPage.Waiting
        finalizeDevice.launch(request)
    }

    private fun handleResult(request: Int, result: Int) {
        Log.i(TAG, "request=$request result=$result owner=$owner")
        when {
            request == PROVISION && result == OWNER_SET && owner -> finalizeOwner()
            request == FINALIZE && result == RESULT_OK && owner -> {
                Settings.Global.putInt(contentResolver, "device_provisioned", 1)
                Settings.Secure.putInt(contentResolver, "user_setup_complete", 1)
                disableEntry()
                finish()
            }
            else -> errorPage(getString(R.string.result_error, result, owner))
        }
    }

    private fun disableEntry() = packageManager.setComponentEnabledSetting(
        ComponentName(packageName, "$packageName.Welcome"),
        PackageManager.COMPONENT_ENABLED_STATE_DISABLED, PackageManager.DONT_KILL_APP
    )

    // AVD の背面カメラに指定した動画の輝度成分を ZXing で読む。
    private fun scan() {
        if (checkSelfPermission(CAMERA) != PackageManager.PERMISSION_GRANTED) {
            permission.launch(CAMERA)
            return
        }
        page = SetupPage.Scanning
    }

    private fun attachCamera(view: TextureView) {
        view.surfaceTextureListener = object : TextureView.SurfaceTextureListener {
            override fun onSurfaceTextureAvailable(surface: SurfaceTexture, w: Int, h: Int) {
                if (page != SetupPage.Scanning) return
                try {
                    val device = Camera.open(0)
                    camera = device
                    device.parameters = device.parameters.apply {
                        setPreviewSize(1280, 720)
                        previewFormat = ImageFormat.NV21
                    }
                    device.setPreviewTexture(surface)
                    device.setPreviewCallback { bytes, source ->
                        if (bytes == null || camera !== source) return@setPreviewCallback
                        val frame = PlanarYUVLuminanceSource(bytes, 1280, 720, 0, 0, 1280, 720, false)
                        val code = try {
                            QRCodeReader().decode(BinaryBitmap(HybridBinarizer(frame))).text
                        } catch (_: ReaderException) { return@setPreviewCallback }
                        source.setPreviewCallback(null)
                        view.post { if (camera === source) provision(code) }
                    }
                    device.startPreview()
                    view.postDelayed({
                        if (camera === device) errorPage(getString(R.string.scan_timeout))
                    }, 20000)
                } catch (e: Exception) { errorPage(getString(R.string.camera_failed, e.message)) }
            }
            override fun onSurfaceTextureSizeChanged(t: SurfaceTexture, w: Int, h: Int) = Unit
            override fun onSurfaceTextureUpdated(t: SurfaceTexture) = Unit
            override fun onSurfaceTextureDestroyed(t: SurfaceTexture) = true
        }
    }

    private fun stopCamera() {
        val previous = camera ?: return
        camera = null
        previous.setPreviewCallback(null)
        previous.stopPreview()
        previous.release()
    }

    override fun onPause() {
        if (page == SetupPage.Scanning) welcome()
        super.onPause()
    }

    private fun errorPage(message: String) {
        Log.w(TAG, message)
        stopCamera()
        page = SetupPage.Error(message)
    }

    companion object {
        const val TAG = "MyDpcSetup"
        const val MP = "com.android.managedprovisioning"
        const val DISPATCH = "android.permission.DISPATCH_PROVISIONING_MESSAGE"
        const val PROVISION = 1
        const val FINALIZE = 2
        const val OWNER_SET = 123 // packages/apps/Provision の RESULT_CODE_DEVICE_OWNER_SET
    }
}
