import android.app.admin.DevicePolicyManager;
import android.os.IBinder;

// AOSP のテスト専用 API。開発 PC が作った未登録の一時 AVD だけで実行する。
// アプリに同梱しない。管理者を設定する API は呼ばない。
public final class SyncSetupState {
    private static final int STATUS_USER_SETUP_COMPLETED = 4;

    public static void main(String[] args) throws Exception {
        Object service = Class.forName("android.os.ServiceManager")
            .getMethod("getService", String.class).invoke(null, "device_policy");
        Class<?> policy = Class.forName("android.app.admin.IDevicePolicyManager");
        Object manager = Class.forName(policy.getName() + "$Stub")
            .getMethod("asInterface", IBinder.class).invoke(null, service);
        var check = policy.getMethod("checkProvisioningPrecondition", String.class, String.class);
        String action = DevicePolicyManager.ACTION_PROVISION_MANAGED_DEVICE;
        int before = (int) check.invoke(manager, action, "dev.mydpc");
        System.out.println("before=" + before);
        if (before == STATUS_USER_SETUP_COMPLETED) {
            policy.getMethod("forceUpdateUserSetupComplete", int.class).invoke(manager, 0);
        }
        int after = (int) check.invoke(manager, action, "dev.mydpc");
        System.out.println("after=" + after);
        if (after != 0) throw new IllegalStateException("Provisioning precondition: " + after);
    }
}
