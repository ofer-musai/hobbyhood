import assert from 'node:assert/strict'
import { test } from 'node:test'
import { ESLint } from 'eslint'
import config from './eslint.config.js'

const eslint = new ESLint({ overrideConfigFile: true, overrideConfig: config })

const rejected = [
    [
        'nested null components',
        'const Content = () => { const Item = () => null; return <Item /> }',
    ],
    ['JSX element variables', 'const details = <div />'],
    ['JSX fragment variables', 'const details = <><div /></>'],
    ['mapped JSX variables', 'const cards = groups.map(group => <Card key={group.id} />)'],
    ['conditional JSX variables', 'const details = visible && <Details />'],
    ['JSX render helpers', 'const renderItem = () => <Item />'],
    ['block render helpers', 'const renderItem = () => { return <Item /> }'],
    ['function expression helpers', 'const renderItem = function () { return <Item /> }'],
    ['component declarations', 'function Content() { return <Item /> }'],
    ['default component declarations', 'export default function Content() { return <Item /> }'],
    ['component function expressions', 'const Content = function () { return <Item /> }'],
    ['JSX ternaries', 'const Content = () => compact ? <Compact /> : <Full />'],
    ['JSX with null branches', 'const Content = () => visible ? <Item /> : null'],
    [
        'mapped JSX ternaries',
        'const Content = () => visible ? groups.map(group => <Card key={group.id} />) : null',
    ],
    ['nested components', 'const Content = () => { const Item = () => <div />; return <Item /> }'],
]

const accepted = [
    [
        'early-return components',
        'const Content = () => { if (compact) return <Compact />; return <Full /> }',
    ],
    [
        'scalar ternaries',
        'const Content = () => { const size = compact ? 11 : 14; return <Item size={size} /> }',
    ],
    [
        'direct list rendering',
        'const Content = () => <>{groups.map(group => <Card key={group.id} />)}</>',
    ],
    ['direct conditional visibility', 'const Content = () => <>{visible && <Item />}</>'],
    ['JSX props', 'const Content = () => <Button leftSection={<Icon />} />'],
    ['exported arrow components', 'export const Content = () => <Item />'],
    ['default arrow components', 'const Content = () => <Item />; export default Content'],
    ['null arrow components', 'const Content = () => null'],
    ['non-component function declarations', 'function formatLabel() { return String(42) }'],
    ['non-render callbacks', 'const names = groups.map(group => group.name)'],
]

async function styleMessages(source) {
    const [result] = await eslint.lintText(source, { filePath: 'src/style-fixture.tsx' })
    assert.equal(result.fatalErrorCount, 0)
    return result.messages.filter((message) => message.ruleId === 'no-restricted-syntax')
}

for (const [name, source] of rejected) {
    test(`rejects ${name}`, async () => {
        assert.ok((await styleMessages(source)).length > 0)
    })
}

for (const [name, source] of accepted) {
    test(`allows ${name}`, async () => {
        assert.deepEqual(await styleMessages(source), [])
    })
}
