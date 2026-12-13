const path = require('path');
const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);

// The Parse SDK's React Native build calls require('crypto').randomUUID, which React Native
// does not have. Point it at a small expo-crypto shim.
const cryptoShim = path.resolve(__dirname, 'src/shims/crypto.ts');
const upstream = config.resolver.resolveRequest;
config.resolver.resolveRequest = (context, moduleName, platform) => {
  if (moduleName === 'crypto') return { type: 'sourceFile', filePath: cryptoShim };
  return (upstream ?? context.resolveRequest)(context, moduleName, platform);
};

module.exports = config;
