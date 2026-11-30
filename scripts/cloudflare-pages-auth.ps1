# Pages-only CD credential; separate from Worker maintenance and admin credentials.
$ErrorActionPreference = 'Stop'
if ($env:OS -ne 'Windows_NT') { throw 'WINDOWS_DPAPI_REQUIRED' }
$directory = Join-Path ([Environment]::GetFolderPath('LocalApplicationData')) 'BARBEXA\credentials'
$existing = Import-Clixml -LiteralPath (Join-Path $directory 'cloudflare-production.clixml')
$account = $existing.UserName
$path = Join-Path $directory 'cloudflare-pages-deploy.clixml'
if (Test-Path -LiteralPath $path) { throw 'PAGES_CREDENTIAL_ALREADY_EXISTS_PRESERVED' }
$secureToken = Read-Host 'Token exclusivo: Account / Cloudflare Pages / Edit (entrada oculta)' -AsSecureString
$credential = New-Object System.Management.Automation.PSCredential($account, $secureToken)
$headers = $null
try {
    $headers = @{ Authorization = 'Bearer ' + $credential.GetNetworkCredential().Password }
    $result = Invoke-RestMethod -Uri "https://api.cloudflare.com/client/v4/accounts/$account/pages/projects/barbexa" -Headers $headers -TimeoutSec 30
    if (-not $result.success -or $result.result.name -ne 'barbexa' -or $result.result.production_branch -ne 'main') { throw 'PAGES_TARGET_MISMATCH' }
    $credential | Export-Clixml -LiteralPath $path
    $check = Import-Clixml -LiteralPath $path
    if ($check.UserName -ne $account -or $check.GetNetworkCredential().Password -cne $credential.GetNetworkCredential().Password) { throw 'DPAPI_CHECK_FAILED' }
    Write-Host 'Token exclusivo Pages verificado y cifrado fuera de Git. No se desplego ni modifico DNS.'
} catch {
    throw 'No se completo la verificacion del token Pages. Revisar permiso Pages Edit y cuenta; no compartir el token.'
} finally {
    if ($headers) { $headers.Clear() }
    $credential=$null; $existing=$null; $secureToken=$null; $check=$null
}
