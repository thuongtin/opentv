import ts from 'typescript';

const HAN = /\p{Script=Han}/u;
const RUNTIME_IMPORT = "import { tv as __tv, tvf as __tvf, tx as __tx } from '@/i18n/vi/runtime.ts';\n";
const LOCALE_CONDITION = /\b(isZh|isChinese|zh)\b|zh-CN|locale/i;

interface Edit { start: number; end: number; text: string }
export interface InlineKey { key: string }

function isTextNode(node: ts.Node): node is ts.StringLiteral | ts.NoSubstitutionTemplateLiteral | ts.TemplateExpression {
  return ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node) || ts.isTemplateExpression(node);
}

/** Han in the literal parts only; `${...}` expressions are inspected separately. */
function literalText(node: ts.StringLiteral | ts.NoSubstitutionTemplateLiteral | ts.TemplateExpression): string {
  if (!ts.isTemplateExpression(node)) return node.text;
  return [node.head.text, ...node.templateSpans.map((span) => span.literal.text)].join(' ');
}

function hasHanText(node: ts.Node): boolean {
  if (isTextNode(node)) return HAN.test(literalText(node));
  if (ts.isParenthesizedExpression(node)) return hasHanText(node.expression);
  if (ts.isConditionalExpression(node)) return hasHanText(node.whenTrue) || hasHanText(node.whenFalse);
  if (ts.isBinaryExpression(node) && node.operatorToken.kind === ts.SyntaxKind.PlusToken) {
    return hasHanText(node.left) || hasHanText(node.right);
  }
  return false;
}

/** Key and arguments for one translatable string or template expression. */
function describe(node: ts.StringLiteral | ts.NoSubstitutionTemplateLiteral | ts.TemplateExpression) {
  if (!ts.isTemplateExpression(node)) return { key: node.text, args: [] as ts.Expression[], quasis: [] as string[] };
  const quasis = [node.head.rawText ?? node.head.text, ...node.templateSpans.map((span) => span.literal.rawText ?? span.literal.text)];
  const cooked = [node.head.text, ...node.templateSpans.map((span) => span.literal.text)];
  let key = cooked[0];
  node.templateSpans.forEach((_, index) => { key += `{${index}}${cooked[index + 1]}`; });
  return { key, args: node.templateSpans.map((span) => span.expression), quasis };
}

function collectEnglishSide(node: ts.Node, out: Array<ts.StringLiteral | ts.NoSubstitutionTemplateLiteral | ts.TemplateExpression>) {
  if (isTextNode(node)) {
    const text = literalText(node);
    if (!HAN.test(text) && /[A-Za-z]/.test(text)) out.push(node);
    return;
  }
  if (ts.isParenthesizedExpression(node)) return collectEnglishSide(node.expression, out);
  // `isZh ? { a: '中文' } : { a: 'English' }` and `isZh ? [..] : [..]`: translate the display-looking values.
  if (ts.isObjectLiteralExpression(node)) {
    for (const prop of node.properties) if (ts.isPropertyAssignment(prop)) collectCopyValues(prop.initializer, out);
    return;
  }
  if (ts.isArrayLiteralExpression(node)) {
    for (const element of node.elements) collectCopyValues(element, out);
    return;
  }
  if (ts.isConditionalExpression(node)) {
    collectEnglishSide(node.whenTrue, out);
    collectEnglishSide(node.whenFalse, out);
    return;
  }
  if (ts.isBinaryExpression(node) && node.operatorToken.kind === ts.SyntaxKind.PlusToken) {
    collectEnglishSide(node.left, out);
    collectEnglishSide(node.right, out);
  }
}

function collectCopyValues(node: ts.Node, out: Array<ts.StringLiteral | ts.NoSubstitutionTemplateLiteral | ts.TemplateExpression>) {
  if (isTextNode(node)) {
    if (looksLikeCopy(literalText(node)) && !HAN.test(literalText(node))) out.push(node);
    return;
  }
  if (ts.isObjectLiteralExpression(node) || ts.isArrayLiteralExpression(node)) collectEnglishSide(node, out);
}

/** English literals that sit opposite a Han literal in a conditional expression. */
export function findInlineTargets(code: string, fileName = 'file.tsx', withTables = false, hanOnly = true) {
  const kind = fileName.endsWith('x') ? ts.ScriptKind.TSX : ts.ScriptKind.TS;
  const source = ts.createSourceFile(fileName, code, ts.ScriptTarget.Latest, true, kind);
  const targets: Array<ts.StringLiteral | ts.NoSubstitutionTemplateLiteral | ts.TemplateExpression> = [];
  const seen = new Set<ts.Node>();
  const add = (found: typeof targets) => {
    for (const item of found) if (!seen.has(item)) { seen.add(item); targets.push(item); }
  };
  (function visit(node: ts.Node) {
    if (ts.isConditionalExpression(node) && (hasHanText(node.whenTrue) || ((ts.isObjectLiteralExpression(node.whenTrue) || ts.isArrayLiteralExpression(node.whenTrue)) && hasHanDeep(node.whenTrue)))) {
      const found: typeof targets = [];
      collectEnglishSide(node.whenFalse, found);
      add(found);
    }
    add(siblingTargets(node, withTables));
    if (hanOnly && isTextNode(node) && isHanOnlyDisplay(node)) add([node]);
    ts.forEachChild(node, visit);
  })(source);
  return targets;
}

const COMPARE_CALL = /(?:^|\.)(?:includes|startsWith|endsWith|indexOf|lastIndexOf|test|match|matchAll|split|replace|replaceAll|localeCompare|has|get|set|delete|add|RegExp|import|require|__tv|__tvf|__tx|querySelector|querySelectorAll|getAttribute|setAttribute|addEventListener|removeEventListener|dispatchEvent|CustomEvent|Error|ApiError|log|warn|error|info|debug)$/;
const SKIP_ATTRS = new Set(['key', 'className', 'id', 'name', 'type', 'role', 'data-testid', 'htmlFor', 'href', 'src', 'value', 'style', 'to']);

/** Han literal that is shown to the user without an English twin (shown as-is for every non-Chinese locale). */
function isHanOnlyDisplay(node: TextTarget): boolean {
  if (!HAN.test(literalText(node))) return false;
  let child: ts.Node = node;
  for (let parent = node.parent; parent; child = parent, parent = parent.parent) {
    if (ts.isConditionalExpression(parent) && parent.whenTrue === child) return false;
    if (ts.isPropertyAssignment(parent) && parent.initializer === child) {
      const name = parent.name.getText().replace(/['"]/g, '');
      if (/^(zh|zhCN|zh-CN)$|(Zh|ZH|_zh)$/.test(name)) return false;
      // Search tokens and text sent to models keep their original wording.
      if (/^(keywords|prompt|systemPrompt|negativePrompt|query)$/.test(name)) return false;
    }
    if (ts.isVariableDeclaration(parent) && /(ZH|Zh)$/.test(parent.name.getText())) return false;
    if (ts.isIfStatement(parent) && parent.thenStatement === child && !parent.elseStatement) return false;
    if (ts.isCaseClause(parent) && parent.expression === child) return false;
    if (ts.isBinaryExpression(parent) && /^(===|!==|==|!=|in)$/.test(parent.operatorToken.getText())) return false;
    if (ts.isElementAccessExpression(parent) && parent.argumentExpression === child) return false;
    if ((ts.isPropertyAssignment(parent) || ts.isPropertySignature(parent) || ts.isShorthandPropertyAssignment(parent)) && 'name' in parent && parent.name === child) return false;
    if (ts.isCallExpression(parent) && parent.arguments.includes(child as ts.Expression) && COMPARE_CALL.test(parent.expression.getText())) return false;
    if (ts.isNewExpression(parent) && /RegExp|Error|Map|Set/.test(parent.expression.getText())) return false;
    if (ts.isJsxAttribute(parent) && SKIP_ATTRS.has(parent.name.getText())) return false;
    if (ts.isImportDeclaration(parent) || ts.isExportDeclaration(parent) || ts.isLiteralTypeNode(parent) || ts.isTypeNode(parent)) return false;
    if (ts.isTaggedTemplateExpression(parent)) return false;
    if (ts.isSourceFile(parent)) break;
  }
  return true;
}

type TextTarget = ts.StringLiteral | ts.NoSubstitutionTemplateLiteral | ts.TemplateExpression;

const ZH_SUFFIX = /(Zh|ZH|_zh|_ZH)$/;
const EN_SUFFIX = /(En|EN|_en|_EN)$/;

function propertyName(prop: ts.ObjectLiteralElementLike): string | undefined {
  if (!ts.isPropertyAssignment(prop)) return undefined;
  const name = prop.name;
  return ts.isIdentifier(name) || ts.isStringLiteral(name) ? name.text : undefined;
}

function looksLikeCopy(text: string): boolean {
  if (!/[A-Za-z]/.test(text) || /otv-|^var\(|^M\d|^https?:|^#|^<|^\./.test(text)) return false;
  return /^[A-Z]/.test(text) || /\s/.test(text);
}

/** Every English-looking text literal below `node` (property keys excluded). */
function collectDeepEnglish(node: ts.Node, out: TextTarget[]) {
  if (isTextNode(node)) {
    const parent = node.parent;
    const isKey = parent && (ts.isPropertyAssignment(parent) || ts.isPropertySignature(parent)) && parent.name === node;
    const text = literalText(node);
    const attr = parent && ts.isJsxAttribute(parent) ? parent.name.getText() : undefined;
    const copyAttr = attr === undefined || ['title', 'aria-label', 'placeholder', 'alt', 'label'].includes(attr);
    if (!isKey && copyAttr && !HAN.test(text) && looksLikeCopy(text)) out.push(node);
    return;
  }
  if (ts.isCallExpression(node) || ts.isTaggedTemplateExpression(node)) return;
  ts.forEachChild(node, (child) => collectDeepEnglish(child, out));
}

/** Han-vs-English pairs that are not a single conditional: `xZh`/`xEn` props, `{zh, en}`, `*_ZH`/`*_EN` consts, `if (zh) return 'x'; return 'y'`. */
function siblingTargets(node: ts.Node, withTables: boolean): TextTarget[] {
  const out: TextTarget[] = [];
  // Table pairs are evaluated at module load, so they are translated where they are read (`__tx`); here they only feed the catalog keys.
  if (withTables && ts.isObjectLiteralExpression(node)) {
    const names = new Map(node.properties.map((prop) => [propertyName(prop), prop] as const));
    for (const prop of node.properties) {
      const name = propertyName(prop);
      if (!name || !ts.isPropertyAssignment(prop) || !hasHanDeep(prop.initializer)) continue;
      let partner: string | undefined;
      if (name === 'zh' || name === 'zhCN' || name === 'zh-CN') partner = ['en', 'enUS', 'en-US'].find((candidate) => names.has(candidate));
      else if (ZH_SUFFIX.test(name)) {
        const base = name.replace(ZH_SUFFIX, '');
        partner = [base + 'En', base + 'EN', base + '_en', base + '_EN'].find((candidate) => names.has(candidate));
      }
      const target = partner ? names.get(partner) : undefined;
      if (target && ts.isPropertyAssignment(target)) collectDeepEnglish(target.initializer, out);
    }
  }
  if (withTables && ts.isVariableDeclarationList(node)) {
    const decls = new Map(node.declarations.filter((d) => ts.isIdentifier(d.name)).map((d) => [(d.name as ts.Identifier).text, d] as const));
    for (const [name, decl] of decls) {
      if (!EN_SUFFIX.test(name) || !decl.initializer) continue;
      const zhName = name.replace(EN_SUFFIX, (m) => (m.toUpperCase() === m ? m.replace('EN', 'ZH').replace('en', 'zh') : m.replace('En', 'Zh').replace('en', 'zh')));
      const zhDecl = decls.get(zhName);
      if (zhDecl?.initializer && hasHanDeep(zhDecl.initializer)) collectDeepEnglish(decl.initializer, out);
    }
  }
  if (ts.isBlock(node) || ts.isCaseClause(node) || ts.isDefaultClause(node) || ts.isSourceFile(node)) {
    const list = ts.isBlock(node) || ts.isSourceFile(node) ? node.statements : node.statements;
    list.forEach((statement, index) => {
      const next = list[index + 1];
      if (!next || !ts.isIfStatement(statement) || !hasHanDeep(statement.thenStatement)) return;
      if (statement.elseStatement) return;
      if (ts.isReturnStatement(next) && next.expression) collectDeepEnglish(next.expression, out);
    });
  }
  return out;
}

function hasHanDeep(node: ts.Node): boolean {
  if (isTextNode(node)) return HAN.test(literalText(node));
  let found = false;
  ts.forEachChild(node, (child) => { if (!found && hasHanDeep(child)) found = true; });
  return found;
}

/** `isZh ? table.zh : table.en` style reads: the English operand is a value looked up at render time. */
export function findTableReads(code: string, fileName = 'file.tsx'): ts.Expression[] {
  const kind = fileName.endsWith('x') ? ts.ScriptKind.TSX : ts.ScriptKind.TS;
  const source = ts.createSourceFile(fileName, code, ts.ScriptTarget.Latest, true, kind);
  const found: ts.Expression[] = [];
  (function visit(node: ts.Node) {
    if (ts.isConditionalExpression(node) && LOCALE_CONDITION.test(node.condition.getText())) {
      const falseSide = node.whenFalse;
      const dynamic = ts.isIdentifier(falseSide) || ts.isPropertyAccessExpression(falseSide) || ts.isElementAccessExpression(falseSide);
      const trueSide = node.whenTrue;
      const trueDynamic = ts.isIdentifier(trueSide) || ts.isPropertyAccessExpression(trueSide) || ts.isElementAccessExpression(trueSide);
      if (dynamic && trueDynamic && !ts.isIdentifier(falseSide)) found.push(falseSide);
      else if (dynamic && trueDynamic && ts.isIdentifier(falseSide) && /^[A-Z0-9_]+$/.test(falseSide.text)) found.push(falseSide);
    }
    ts.forEachChild(node, visit);
  })(source);
  return found;
}

/**
 * `shared/` and `web/src/i18n/` modules that build user-facing copy in code (not dictionaries). Only their locale conditionals are rewritten: model prompts
 * and stored names in other shared files must keep their wording, and Han-only literals there are not display text.
 */
export const LIMITED_INLINE_FILES = /\/shared\/(agent-utils|agent-action|media-limit|provider-errors|canvas-ports)\.ts$|\/web\/src\/i18n\/(local-h3|video-orders|generation-modes|provider-failures)\.ts$/;

export function isLimitedInlineFile(fileName: string): boolean {
  return LIMITED_INLINE_FILES.test(fileName.replace(/\\/g, '/'));
}

export function inlineKeys(code: string, fileName?: string): string[] {
  return findInlineTargets(code, fileName, true, !fileName || !isLimitedInlineFile(fileName)).map((node) => describe(node).key);
}

/** Rewrite the English side of locale conditionals to look up the Vietnamese catalog. */
export function transformInline(code: string, fileName = 'file.tsx'): string | null {
  if (!HAN.test(code)) return null;
  let current = code;
  let changed = false;
  for (let pass = 0; pass < 6; pass += 1) {
    const targets = findInlineTargets(current, fileName, false, !isLimitedInlineFile(fileName));
    // Replace only outermost nodes this pass; nested conditionals are handled by the next pass.
    const outer = targets.filter((node) => !targets.some((other) => other !== node && other.pos <= node.pos && other.end >= node.end));
    if (!outer.length) break;
    const edits: Edit[] = outer.map((node) => {
      const info = describe(node);
      const start = node.getStart();
      const inAttr = ts.isJsxAttribute(node.parent);
      const wrap = (text: string) => (inAttr ? `{${text}}` : text);
      if (!info.args.length) return { start, end: node.end, text: wrap(`__tv(${JSON.stringify(info.key)})`) };
      const params = info.args.map((_, index) => `__a${index}`);
      const body = info.quasis.map((quasi, index) => quasi + (index < params.length ? `\${${params[index]}}` : '')).join('');
      const argText = info.args.map((arg) => arg.getText()).join(', ');
      return { start, end: node.end, text: wrap(`__tvf(${JSON.stringify(info.key)}, [${argText}], (${params.join(', ')}) => \`${body}\`)`) };
    });
    edits.sort((a, b) => b.start - a.start);
    for (const edit of edits) current = current.slice(0, edit.start) + edit.text + current.slice(edit.end);
    changed = true;
  }
  const reads = findTableReads(current, fileName);
  if (reads.length) {
    const edits: Edit[] = reads.map((node) => ({ start: node.getStart(), end: node.end, text: `__tx(${node.getText()})` }));
    edits.sort((a, b) => b.start - a.start);
    for (const edit of edits) current = current.slice(0, edit.start) + edit.text + current.slice(edit.end);
    changed = true;
  }
  if (!changed) return null;
  return RUNTIME_IMPORT + current;
}

export function viInlinePlugin() {
  return {
    name: 'opentv:vi-inline',
    enforce: 'pre' as const,
    transform(code: string, id: string) {
      const clean = id.split('?')[0];
      const webFile = /\/web\/src\/.*\.tsx?$/.test(clean) && !clean.includes('/i18n/');
      if ((!webFile && !isLimitedInlineFile(clean)) || clean.includes('/node_modules/')) return null;
      const out = transformInline(code, clean);
      return out ? { code: out, map: null } : null;
    },
  };
}
