# Security

## Reporting a vulnerability

Please report a security problem privately, by email to **lawrence.xiao@nika.eco**. Do not open a public issue for it.

Say which version of `@nika-js/onlymap` you use and how to reproduce the problem. We acknowledge reports and keep you informed while we assess them.

## Supported versions

Security fixes are released for the **latest version** of `@nika-js/onlymap` only.

The package bundles its dependencies (deck.gl, luma.gl, MapLibre, the GeoTIFF and Zarr readers and others) at exact versions. So a fix for a problem in one of them is always a new release of this package: update to the latest version to get it.

## Advisories

Every working day we check the bundled components against the public advisory databases.

We publish advisories for this package on this repository's **Security** tab, with the affected versions and the fixed version, so that `npm audit` and Dependabot can report them. The changelog marks a release that contains a security fix.

Each release also ships `sbom.cdx.json`, a CycloneDX list of the bundled components, so your own scanner can check them (see "What is bundled (SBOM)" in the README).

## Response times

Response and remediation times for licensed customers are set out in their agreement.
