package expo.modules.mltranslate

import com.google.mlkit.common.model.DownloadConditions
import com.google.mlkit.nl.translate.TranslateLanguage
import com.google.mlkit.nl.translate.Translation
import com.google.mlkit.nl.translate.TranslatorOptions
import expo.modules.kotlin.Promise
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

/**
 * Translates text on the device with Google ML Kit. The language model (~30 MB) is downloaded
 * once per language on first use; after that translation works offline and nothing leaves the phone.
 */
class MLTranslateModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("MLTranslate")

    AsyncFunction("translate") { text: String, source: String, target: String, promise: Promise ->
      val from = TranslateLanguage.fromLanguageTag(source)
      val to = TranslateLanguage.fromLanguageTag(target)
      if (from == null || to == null) {
        promise.reject("ERR_UNSUPPORTED_LANGUAGE", "Translation from $source to $target is not supported", null)
      } else {
        val translator = Translation.getClient(
          TranslatorOptions.Builder().setSourceLanguage(from).setTargetLanguage(to).build()
        )
        translator.downloadModelIfNeeded(DownloadConditions.Builder().build())
          .onSuccessTask { translator.translate(text) }
          .addOnSuccessListener { result ->
            promise.resolve(result)
            translator.close()
          }
          .addOnFailureListener { error ->
            promise.reject("ERR_TRANSLATE", error.message ?: "Translation failed", error)
            translator.close()
          }
      }
      Unit
    }
  }
}
