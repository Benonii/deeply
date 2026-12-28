const { join } = require('node:path');

const SOURCE_FOLDER = join(__dirname, 'src');

const NATIVE_MODULES = { 'lucide-react': 'lucide-react-native' };

function readNativeSource(source) {
  if (source.startsWith('@/')) return join(SOURCE_FOLDER, source.slice(2));
  return NATIVE_MODULES[source] ?? source;
}

const resolveSourcePaths = () => ({
  visitor: {
    'ImportDeclaration|ExportNamedDeclaration|ExportAllDeclaration': ({ node }) => {
      if (node.source) node.source.value = readNativeSource(node.source.value);
    }
  }
});

const inlineConvexURL = ({ types }) => ({
  visitor: {
    MemberExpression: (path) => {
      if (!path.matchesPattern('process.env.DEEPLY_APP_CONVEX_URL')) return;
      path.replaceWith(types.valueToNode(process.env.DEEPLY_APP_CONVEX_URL));
    }
  }
});

module.exports = {
  presets: ['module:@react-native/babel-preset'],
  plugins: [resolveSourcePaths, inlineConvexURL]
};
