# ti.macos.panels native project

## Documentation

- Full module documentation: [`../README.md`](../README.md)
- Packaged module docs source: [`../documentation/index.md`](../documentation/index.md)

## Build

```bash
cd ..
node scripts/build.cjs
```

The build creates `dist/ti.macos.panels-iphone-1.1.0.zip` under `ios/`.

## Notes

- Module id: `ti.macos.panels`
- Platform: `iphone`
- Minimum Titanium SDK: `13.2.0`
- Catalyst support is enabled via `mac: true` in `manifest`.

The script defaults to the official `13.2.0.GA` SDK. Pass another installed SDK as an argument to build with it. The build hook runs only in this repository. The ZIP includes the example app and its translations, and leaves out the hook.
