# One-time Windows credential setup for maintenance Worker and later Pages P009.
# No deployment, DNS change, Supabase call or plaintext credential file.
$ErrorActionPreference = 'Stop'
if ($env:OS -ne 'Windows_NT') { throw 'WINDOWS_DPAPI_REQUIRED' }
$account = (Read-Host 'Cloudflare Account ID (32 caracteres hexadecimales)').Trim()
if ($account -notmatch '^[a-fA-F0-9]{32}$') { throw 'CLOUDFLARE_ACCOUNT_ID_INVALID' }
$secureToken = Read-Host 'API Token Cloudflare limitado a Workers y Pages (entrada oculta)' -AsSecureString
$credential = New-Object System.Management.Automation.PSCredential($account, $secureToken)
$headers = $null
$token = $null
try {
    $token = $credential.GetNetworkCredential().Password
    $headers = @{ Authorization = 'Bearer ' + $token }
    # Account Settings Read confirms the selected destination, without logging its data.
    $result = Invoke-RestMethod -Method Get -Uri "https://api.cloudflare.com/client/v4/accounts/$account" -Headers $headers -TimeoutSec 30
    if (-not $result.success -or $result.result.id -ne $account) { throw 'ACCOUNT_MISMATCH' }
    $directory = Join-Path ([Environment]::GetFolderPath('LocalApplicationData')) 'BARBEXA\credentials'
    New-Item -ItemType Directory -Path $directory -Force | Out-Null
    $path = Join-Path $directory 'cloudflare-production.clixml'
    if (Test-Path -LiteralPath $path) { throw 'CREDENTIAL_ALREADY_EXISTS_PRESERVED' }
    $credential | Export-Clixml -LiteralPath $path
    $restored = Import-Clixml -LiteralPath $path
    if ($restored.UserName -ne $account -or $restored.GetNetworkCredential().Password -cne $token) {
        throw 'DPAPI_VERIFICATION_FAILED'
    }
    Write-Host 'Destino Cloudflare verificado. Credencial cifrada DPAPI guardada fuera de Git.'
    Write-Host 'Preparada para Worker y Pages. No se desplego ni modifico ningun servicio.'
} catch {
    # Do not print HTTP bodies, tokens, headers or exception details.
    if ($_.Exception.Message -eq 'CREDENTIAL_ALREADY_EXISTS_PRESERVED') {
        throw 'La credencial existente se conservo; no fue reemplazada.'
    }
    throw 'No se completo la verificacion/almacenamiento. Revisar Account ID, permisos y conectividad; no compartir el token.'
} finally {
    if ($headers) { $headers.Clear() }
    $token = $null
    $credential = $null
    $secureToken = $null
    $restored = $null
}
