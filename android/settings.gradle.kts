pluginManagement {
    repositories {
        google()
        mavenCentral()
        gradlePluginPortal()
    }
}
dependencyResolutionManagement {
    repositoriesMode.set(RepositoriesMode.FAIL_ON_PROJECT_REPOS)
    repositories {
        google()
        mavenCentral()
    }
}
rootProject.name = "MyDPC"
include(":app", ":ui")

// 実習用の初期設定アプリは、通常のビルドと実機テストから分離する。
if (providers.gradleProperty("labChecksum").isPresent) include(":avd-setup")
