package dev.mydpc

import android.os.Build
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.input.nestedscroll.nestedScroll
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.*
import androidx.compose.ui.unit.dp
import dev.mydpc.ui.R as UiR
import kotlinx.coroutines.launch

internal data class DeviceState(
    val owner: Boolean,
    val active: Boolean,
    val showingMessage: Boolean,
    val events: Map<Step, String?>,
)

@Composable
internal fun DeviceScreen(
    state: DeviceState,
    snackbar: SnackbarHostState,
    policySync: PolicySyncer,
    onMessageChange: (Boolean) -> Unit,
) {
    var showInfo by rememberSaveable { mutableStateOf(false) }
    val scroll = TopAppBarDefaults.exitUntilCollapsedScrollBehavior()
    val background = MaterialTheme.colorScheme.surfaceContainer
    Scaffold(
        modifier = Modifier.nestedScroll(scroll.nestedScrollConnection),
        containerColor = background,
        topBar = {
            MediumTopAppBar(
                title = { Text(stringResource(R.string.app_name)) },
                actions = {
                    IconButton(onClick = { showInfo = true }) {
                        Icon(painterResource(UiR.drawable.ic_info), stringResource(R.string.about))
                    }
                },
                colors = TopAppBarDefaults.topAppBarColors(containerColor = background),
                scrollBehavior = scroll,
            )
        },
        snackbarHost = { SnackbarHost(snackbar) },
    ) { insets ->
        Column(
            Modifier.padding(insets).fillMaxWidth().verticalScroll(rememberScrollState()),
            horizontalAlignment = Alignment.CenterHorizontally,
        ) {
            Column(Modifier.widthIn(max = 640.dp).fillMaxWidth().padding(16.dp)) {
                OwnerCard(state)
                Spacer(Modifier.height(16.dp))
                LockSetting(state, onMessageChange)
                if (state.owner && state.active) PolicyPanel(policySync)
                SetupHistory(state.events)
            }
        }
    }
    if (showInfo) AboutDialog { showInfo = false }
}

@Composable
private fun PolicyPanel(syncer: PolicySyncer) {
    var input by remember { mutableStateOf("") }
    val scope = rememberCoroutineScope()
    Card(Modifier.padding(top = 16.dp).fillMaxWidth()) {
        Column(Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
            Text(stringResource(R.string.policy), style = MaterialTheme.typography.titleMedium)
            Text(stringResource(R.string.policy_detail), style = MaterialTheme.typography.bodyMedium)
            OutlinedTextField(
                value = input,
                onValueChange = { input = it },
                modifier = Modifier.fillMaxWidth(),
                singleLine = true,
                enabled = !syncer.syncing,
                label = { Text(stringResource(R.string.policy_url)) },
                placeholder = { Text(stringResource(R.string.control_example)) },
                isError = syncer.error == PolicyError.Url,
            )
            Button(
                onClick = { scope.launch { syncer.sync(input) } },
                enabled = input.isNotBlank() && !syncer.syncing,
            ) {
                Text(stringResource(if (syncer.syncing) R.string.syncing else R.string.sync))
            }
            syncer.applied?.let { applied ->
                Text(
                    stringResource(
                        R.string.synced_format,
                        stringResource(if (applied.cameraDisabled) R.string.camera_off else R.string.camera_on),
                        applied.requiredPasswordComplexity,
                    ),
                )
            }
            val errorText = when (syncer.error) {
                PolicyError.Url -> stringResource(R.string.sync_error_url)
                PolicyError.Network -> stringResource(R.string.sync_error_network)
                PolicyError.Server -> stringResource(R.string.sync_error_server, syncer.httpCode ?: 0)
                PolicyError.Invalid -> stringResource(R.string.sync_error_invalid)
                PolicyError.Owner -> stringResource(R.string.sync_error_owner)
                null -> null
            }
            if (errorText != null) Text(errorText, color = MaterialTheme.colorScheme.error)
        }
    }
}

@Composable
private fun OwnerCard(state: DeviceState) {
    val colors = MaterialTheme.colorScheme
    Card(
        colors = CardDefaults.cardColors(
            containerColor = if (state.owner) colors.primaryContainer else colors.secondaryContainer
        ),
    ) {
        Column(Modifier.fillMaxWidth().padding(16.dp)) {
            Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(12.dp)) {
                val symbol = if (state.owner) UiR.drawable.ic_verified_user else UiR.drawable.ic_shield
                Icon(painterResource(symbol), null, Modifier.size(32.dp))
                Text(
                    stringResource(if (state.owner) R.string.owner_yes else R.string.owner_no),
                    style = MaterialTheme.typography.titleLarge,
                    modifier = Modifier.semantics { heading() },
                )
            }
            Spacer(Modifier.height(8.dp))
            Text(
                stringResource(if (state.owner) R.string.owner_detail else R.string.regular_detail),
                style = MaterialTheme.typography.bodyMedium,
            )
            Spacer(Modifier.height(16.dp))
            ApiResult("isDeviceOwnerApp", state.owner)
            Spacer(Modifier.height(4.dp))
            ApiResult("isAdminActive", state.active)
        }
    }
}

@Composable
private fun ApiResult(name: String, result: Boolean) {
    Row(
        Modifier.fillMaxWidth().semantics(mergeDescendants = true) {},
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Text(name, Modifier.weight(1f), style = MaterialTheme.typography.bodyMedium)
        Text(result.toString(), style = MaterialTheme.typography.titleSmall)
    }
}

@Composable
private fun LockSetting(state: DeviceState, onChange: (Boolean) -> Unit) {
    val enabled = state.owner && state.active
    val description = when {
        !enabled -> R.string.owner_required
        state.showingMessage -> R.string.policy_active
        else -> R.string.experiment_detail
    }
    SegmentedListItem(
        checked = state.showingMessage,
        onCheckedChange = onChange,
        enabled = enabled,
        modifier = Modifier.semantics { role = Role.Switch },
        shapes = ListItemDefaults.segmentedShapes(0, 1),
        colors = ListItemDefaults.segmentedColors(
            disabledContentColor = MaterialTheme.colorScheme.onSurface,
            disabledSupportingContentColor = MaterialTheme.colorScheme.onSurfaceVariant,
        ),
        leadingContent = { Icon(painterResource(UiR.drawable.ic_lock), null) },
        supportingContent = { Text(stringResource(description)) },
        trailingContent = {
            Switch(checked = state.showingMessage, onCheckedChange = null, enabled = enabled)
        },
    ) { Text(stringResource(R.string.experiment)) }
}

@Composable
private fun SetupHistory(events: Map<Step, String?>) {
    Text(
        stringResource(R.string.events),
        modifier = Modifier.padding(start = 16.dp, top = 24.dp, bottom = 8.dp).semantics { heading() },
        style = MaterialTheme.typography.titleSmall,
        color = MaterialTheme.colorScheme.primary,
    )
    Column(verticalArrangement = Arrangement.spacedBy(ListItemDefaults.SegmentedGap)) {
        Step.entries.forEachIndexed { index, step ->
            val icon = when (step) {
                Step.MODE -> R.drawable.ic_tune
                Step.ADMIN -> R.drawable.ic_admin_panel_settings
                Step.COMPLIANCE -> R.drawable.ic_fact_check
                Step.COMPLETE -> R.drawable.ic_notifications
            }
            SegmentedListItem(
                shapes = ListItemDefaults.segmentedShapes(index, Step.entries.size),
                leadingContent = { Icon(painterResource(icon), null) },
                supportingContent = { Text(events[step] ?: stringResource(R.string.empty)) },
            ) { Text(stringResource(step.title)) }
        }
    }
    Text(
        stringResource(R.string.event_hint),
        modifier = Modifier.padding(16.dp),
        style = MaterialTheme.typography.bodySmall,
        color = MaterialTheme.colorScheme.onSurfaceVariant,
    )
}

@Composable
private fun AboutDialog(close: () -> Unit) {
    val version = stringResource(
        R.string.version_format, Build.VERSION.RELEASE, Build.VERSION.SDK_INT, LocalContext.current.packageName
    )
    AlertDialog(
        onDismissRequest = close,
        icon = { Icon(painterResource(UiR.drawable.ic_info), null) },
        title = { Text(stringResource(R.string.about)) },
        text = {
            Column(verticalArrangement = Arrangement.spacedBy(16.dp)) {
                Text(stringResource(R.string.admin_description))
                Text(version)
            }
        },
        confirmButton = { TextButton(onClick = close) { Text(stringResource(android.R.string.ok)) } },
    )
}
