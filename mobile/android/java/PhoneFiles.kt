package dev.farmjs.mobile.shell

import android.content.ActivityNotFoundException
import android.net.Uri
import android.webkit.MimeTypeMap
import android.webkit.ValueCallback
import android.webkit.WebChromeClient.FileChooserParams
import android.widget.Toast
import androidx.activity.result.PickVisualMediaRequest
import androidx.activity.result.contract.ActivityResultContracts.CreateDocument
import androidx.activity.result.contract.ActivityResultContracts.GetMultipleContents
import androidx.activity.result.contract.ActivityResultContracts.PickMultipleVisualMedia
import androidx.activity.result.contract.ActivityResultContracts.PickVisualMedia
import androidx.activity.result.contract.ActivityResultContracts.TakePicture
import androidx.appcompat.app.AppCompatActivity
import androidx.core.content.FileProvider
import java.io.File

private const val ANY_TYPE = "*/*"
private const val IMAGE_TYPE = "image/"
private const val PHOTO_FOLDER = "photos"

class PhoneFiles(private val activity: AppCompatActivity) {
    private var waitingPage: ValueCallback<Array<Uri>>? = null
    private var photo: Uri? = null
    private var textToSave = ""

    private val onePicture = activity.registerForActivityResult(PickVisualMedia()) { answerPage(listOfNotNull(it)) }
    private val manyPictures = activity.registerForActivityResult(PickMultipleVisualMedia()) { answerPage(it) }
    private val anyFiles = activity.registerForActivityResult(GetMultipleContents()) { answerPage(it) }
    private val camera = activity.registerForActivityResult(TakePicture()) { isTaken ->
        answerPage(if (isTaken) listOfNotNull(photo) else emptyList())
    }
    private val savePlace = activity.registerForActivityResult(CreateDocument("text/markdown")) { it?.let(::writeText) }

    fun choose(page: ValueCallback<Array<Uri>>, request: FileChooserParams): Boolean {
        answerPage(emptyList())
        waitingPage = page
        val isForImages = request.acceptTypes.isNotEmpty() && request.acceptTypes.all(::isImageType)
        val images = PickVisualMediaRequest(PickVisualMedia.ImageOnly)
        return open {
            when {
                request.isCaptureEnabled -> camera.launch(createPhoto())
                !isForImages -> anyFiles.launch(ANY_TYPE)
                request.mode == FileChooserParams.MODE_OPEN_MULTIPLE -> manyPictures.launch(images)
                else -> onePicture.launch(images)
            }
        }
    }

    fun saveText(fileName: String, text: String) {
        textToSave = text
        open { savePlace.launch(fileName) }
    }

    private fun isImageType(type: String): Boolean {
        val namedType = MimeTypeMap.getSingleton().getMimeTypeFromExtension(type.removePrefix(".")) ?: type
        return namedType.startsWith(IMAGE_TYPE)
    }

    private fun open(launch: () -> Unit): Boolean = try {
        launch()
        true
    } catch (_: ActivityNotFoundException) {
        Toast.makeText(activity, R.string.no_app_for_this, Toast.LENGTH_SHORT).show()
        answerPage(emptyList())
        true
    }

    private fun answerPage(files: List<Uri>) {
        waitingPage?.onReceiveValue(files.toTypedArray())
        waitingPage = null
    }

    private fun createPhoto(): Uri {
        val folder = File(activity.cacheDir, PHOTO_FOLDER).apply { mkdirs() }
        folder.listFiles()?.forEach(File::delete)
        val file = File.createTempFile("photo", ".jpg", folder)
        return FileProvider.getUriForFile(activity, "${activity.packageName}.photos", file).also { photo = it }
    }

    private fun writeText(place: Uri) {
        val isSaved = runCatching {
            checkNotNull(activity.contentResolver.openOutputStream(place, "wt")).use { it.write(textToSave.toByteArray()) }
        }.isSuccess
        Toast.makeText(activity, if (isSaved) R.string.file_saved else R.string.file_not_saved, Toast.LENGTH_SHORT).show()
    }
}
