const { join } = require('node:path');

const SOURCE_FOLDER = join(__dirname, 'src');

const ICON_LIBRARY = /^lucide-react(-native)?$/;

function readSourcePath(source) {
  return source.startsWith('@/') ? join(SOURCE_FOLDER, source.slice(2)) : source;
}

function readIconPath(iconName) {
  return `lucide-react-native/icons/${iconName.replace(/([a-z0-9])([A-Z])/g, '$1-$2').toLowerCase()}`;
}

const resolveSourcePaths = () => ({
  visitor: {
    'ImportDeclaration|ExportNamedDeclaration|ExportAllDeclaration': ({ node }) => {
      if (node.source) node.source.value = readSourcePath(node.source.value);
    }
  }
});

const importSingleIcons = ({ types }) => ({
  visitor: {
    ImportDeclaration: (path) => {
      const { source, specifiers, importKind } = path.node;
      if (importKind === 'type' || !ICON_LIBRARY.test(source.value)) return;
      path.replaceWithMultiple(
        specifiers.map(({ local, imported }) =>
          types.importDeclaration(
            [types.importDefaultSpecifier(local)],
            types.stringLiteral(readIconPath(imported.name))
          )
        )
      );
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
  plugins: [
    '@babel/plugin-transform-export-namespace-from',
    resolveSourcePaths,
    importSingleIcons,
    inlineConvexURL
  ]
};
