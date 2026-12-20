const releases = 'https://github.com/ptjworks/NebulaLab-Releases/releases'
const latest = releases + '/latest'

function redirect(url) {
  // A permanent or cached redirect would pin visitors to an old release.
  return new Response(null, {
    status: 302,
    headers: { Location: url, 'Cache-Control': 'no-store' },
  })
}

export async function onRequest({ request }) {
  if (request.method !== 'GET' && request.method !== 'HEAD') {
    return new Response(null, { status: 405, headers: { Allow: 'GET, HEAD' } })
  }

  // Inspect GitHub's public redirects without using an API token or proxying the installer.
  const options = { method: 'HEAD', redirect: 'manual', signal: AbortSignal.timeout(8000) }
  try {
    const release = await fetch(latest, options)
    const tagUrl = release.headers.get('Location') || ''
    const version = tagUrl.match(/\/tag\/v(\d+\.\d+\.\d+)$/)?.[1]
    if (release.status !== 302 || !version || tagUrl !== releases + '/tag/v' + version) {
      return redirect(latest)
    }

    const installer = `${releases}/download/v${version}/NebulaLab-${version}-windows-x64-setup.exe`
    const asset = await fetch(installer, options)
    // GitHub redirects to a short-lived signed URL. Keep the stable, versioned URL for users.
    if (asset.status === 302 && asset.headers.get('Location')?.startsWith('https://release-assets.githubusercontent.com/')) {
      return redirect(installer)
    }
  } catch {
    // A timeout or network error should still leave visitors a manual download option.
  }
  return redirect(latest)
}
