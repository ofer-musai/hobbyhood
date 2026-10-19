import js from '@eslint/js'
import globals from 'globals'
import reactHooks from 'eslint-plugin-react-hooks'
import reactRefresh from 'eslint-plugin-react-refresh'
import tseslint from 'typescript-eslint'

const componentStyle = {
    meta: {
        type: 'suggestion',
        schema: [],
        messages: {
            namedProps:
                'Declare a named props type outside the component instead of an inline or composed parameter type.',
            signature:
                'Keep the component signature on one line. Accept props and destructure inside the body if needed.',
            fileSize: 'Keep at most three components per file. Move supporting UI into focused domain component files.',
        },
    },
    create(context) {
        const components = []
        return {
            'VariableDeclarator[id.name=/^[A-Z]/][init.type="ArrowFunctionExpression"]'(node) {
                const component = node.init
                components.push(node)
                const arrow = context.sourceCode.getTokenBefore(component.body)
                if (node.loc.start.line !== arrow.loc.end.line) {
                    context.report({ node, messageId: 'signature' })
                }
                for (const parameter of component.params) {
                    const annotation = parameter.typeAnnotation?.typeAnnotation
                    if (annotation?.type !== 'TSTypeReference' || annotation.typeArguments?.params.length) {
                        context.report({ node: parameter, messageId: 'namedProps' })
                    }
                }
            },
            'Program:exit'() {
                for (const component of components.slice(3)) {
                    context.report({ node: component, messageId: 'fileSize' })
                }
            },
        }
    },
}

export default tseslint.config(
    { ignores: ['dist'] },
    {
        extends: [js.configs.recommended, ...tseslint.configs.recommended],
        files: ['**/*.{ts,tsx}'],
        languageOptions: {
            ecmaVersion: 2020,
            globals: globals.browser,
        },
        plugins: {
            'react-hooks': reactHooks,
            'react-refresh': reactRefresh,
            client: { rules: { 'component-style': componentStyle } },
        },
        rules: {
            ...reactHooks.configs.recommended.rules,
            'react-refresh/only-export-components': ['warn', { allowConstantExport: true }],
            'client/component-style': 'error',
            'no-restricted-syntax': [
                'error',
                {
                    selector: 'VariableDeclarator > :matches(JSXElement, JSXFragment)',
                    message: 'Extract JSX variables into named, module-scope components.',
                },
                {
                    selector:
                        'VariableDeclarator:not([id.name=/^[A-Z]/]) > :matches(ArrowFunctionExpression, FunctionExpression):has(:matches(JSXElement, JSXFragment))',
                    message: 'Replace render helpers with named, module-scope arrow-function components.',
                },
                {
                    selector: 'FunctionDeclaration[id.name=/^[A-Z]/]',
                    message: 'Declare React components as named arrow functions.',
                },
                {
                    selector: 'VariableDeclarator[id.name=/^[A-Z]/] > FunctionExpression',
                    message: 'Declare React components as named arrow functions.',
                },
                {
                    selector:
                        'VariableDeclarator > :matches(CallExpression, LogicalExpression, ArrayExpression, ObjectExpression):has(:matches(JSXElement, JSXFragment))',
                    message:
                        'Render JSX directly or extract a named, module-scope component instead of storing it in a variable.',
                },
                {
                    selector:
                        'ConditionalExpression > :matches(JSXElement, JSXFragment, CallExpression:has(:matches(JSXElement, JSXFragment)))',
                    message: 'Select JSX components with if and early returns instead of a ternary.',
                },
                {
                    selector:
                        ':matches(FunctionDeclaration, FunctionExpression, ArrowFunctionExpression) :matches(FunctionDeclaration[id.name=/^[A-Z]/], VariableDeclarator[id.name=/^[A-Z]/][init.type=/^(ArrowFunctionExpression|FunctionExpression)$/])',
                    message: 'Declare extracted components at module scope, not inside another component.',
                },
            ],
        },
    },
)
