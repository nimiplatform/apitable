import type {
  CellValue,
  Datasheet,
  DatasheetRecord,
  FieldDefinition,
  FormulaEvalResult,
} from './types';

type TokenKind =
  | 'number'
  | 'string'
  | 'ident'
  | 'field'
  | 'op'
  | 'lparen'
  | 'rparen'
  | 'comma'
  | 'eof';

interface Token {
  readonly kind: TokenKind;
  readonly text: string;
  readonly pos: number;
}

type AstNode =
  | { readonly kind: 'number'; readonly value: number }
  | { readonly kind: 'string'; readonly value: string }
  | { readonly kind: 'boolean'; readonly value: boolean }
  | { readonly kind: 'field'; readonly ref: string }
  | { readonly kind: 'unary'; readonly op: '-' | '+' | '!'; readonly arg: AstNode }
  | { readonly kind: 'binary'; readonly op: string; readonly left: AstNode; readonly right: AstNode }
  | { readonly kind: 'call'; readonly name: string; readonly args: readonly AstNode[] };

type ScalarVal = string | number | boolean | null;

const MAX_EXPRESSION_LENGTH = 1024;
const MAX_AST_DEPTH = 32;

function tokenize(expression: string): Token[] {
  if (expression.length > MAX_EXPRESSION_LENGTH) {
    throw new Error('#LEN!');
  }
  const tokens: Token[] = [];
  let i = 0;
  const n = expression.length;

  while (i < n) {
    const ch = expression[i]!;
    if (/\s/.test(ch)) {
      i += 1;
      continue;
    }

    // Field reference: {Field Name} or {fieldId}
    if (ch === '{') {
      const start = i;
      i += 1;
      let ref = '';
      while (i < n && expression[i] !== '}') {
        ref += expression[i];
        i += 1;
      }
      if (i >= n || expression[i] !== '}') {
        throw new Error('#SYNTAX!');
      }
      i += 1;
      tokens.push({ kind: 'field', text: ref.trim(), pos: start });
      continue;
    }

    // String literal "..." or '...'
    if (ch === '"' || ch === "'") {
      const quote = ch;
      const start = i;
      i += 1;
      let val = '';
      while (i < n && expression[i] !== quote) {
        if (expression[i] === '\\' && i + 1 < n) {
          i += 1;
          val += expression[i];
        } else {
          val += expression[i];
        }
        i += 1;
      }
      if (i >= n) {
        throw new Error('#SYNTAX!');
      }
      i += 1;
      tokens.push({ kind: 'string', text: val, pos: start });
      continue;
    }

    // Number literal
    if (/\d/.test(ch) || (ch === '.' && i + 1 < n && /\d/.test(expression[i + 1]!))) {
      const start = i;
      let numStr = '';
      let sawDot = false;
      while (i < n) {
        const c = expression[i]!;
        if (/\d/.test(c)) {
          numStr += c;
          i += 1;
        } else if (c === '.' && !sawDot) {
          sawDot = true;
          numStr += c;
          i += 1;
        } else {
          break;
        }
      }
      tokens.push({ kind: 'number', text: numStr, pos: start });
      continue;
    }

    // Two-character comparison operators
    const two = expression.slice(i, i + 2);
    if (two === '==' || two === '!=' || two === '<>' || two === '<=' || two === '>=') {
      tokens.push({ kind: 'op', text: two, pos: i });
      i += 2;
      continue;
    }

    // Single-character punctuation & operators
    if (ch === '(') {
      tokens.push({ kind: 'lparen', text: ch, pos: i });
      i += 1;
      continue;
    }
    if (ch === ')') {
      tokens.push({ kind: 'rparen', text: ch, pos: i });
      i += 1;
      continue;
    }
    if (ch === ',') {
      tokens.push({ kind: 'comma', text: ch, pos: i });
      i += 1;
      continue;
    }
    if ('+-*/=<>!&'.includes(ch)) {
      tokens.push({ kind: 'op', text: ch, pos: i });
      i += 1;
      continue;
    }

    // Identifier (function name or TRUE/FALSE)
    if (/[A-Za-z_]/.test(ch)) {
      const start = i;
      let ident = '';
      while (i < n && /[A-Za-z0-9_]/.test(expression[i]!)) {
        ident += expression[i];
        i += 1;
      }
      tokens.push({ kind: 'ident', text: ident, pos: start });
      continue;
    }

    throw new Error('#SYNTAX!');
  }

  tokens.push({ kind: 'eof', text: '', pos: n });
  return tokens;
}

class FormulaParser {
  private readonly tokens: readonly Token[];
  private cursor = 0;

  constructor(tokens: readonly Token[]) {
    this.tokens = tokens;
  }

  private peek(): Token {
    return this.tokens[this.cursor] ?? this.tokens[this.tokens.length - 1]!;
  }

  private consume(): Token {
    const tok = this.peek();
    if (this.cursor < this.tokens.length - 1) {
      this.cursor += 1;
    }
    return tok;
  }

  parse(): AstNode {
    const node = this.parseComparison(0);
    if (this.peek().kind !== 'eof') {
      throw new Error('#SYNTAX!');
    }
    return node;
  }

  private parseComparison(depth: number): AstNode {
    if (depth > MAX_AST_DEPTH) throw new Error('#DEPTH!');
    let left = this.parseAdditive(depth + 1);
    while (
      this.peek().kind === 'op' &&
      ['=', '==', '!=', '<>', '<', '<=', '>', '>='].includes(this.peek().text)
    ) {
      const op = this.consume().text;
      const right = this.parseAdditive(depth + 1);
      left = { kind: 'binary', op, left, right };
    }
    return left;
  }

  private parseAdditive(depth: number): AstNode {
    if (depth > MAX_AST_DEPTH) throw new Error('#DEPTH!');
    let left = this.parseMultiplicative(depth + 1);
    while (this.peek().kind === 'op' && ['+', '-', '&'].includes(this.peek().text)) {
      const op = this.consume().text;
      const right = this.parseMultiplicative(depth + 1);
      left = { kind: 'binary', op, left, right };
    }
    return left;
  }

  private parseMultiplicative(depth: number): AstNode {
    if (depth > MAX_AST_DEPTH) throw new Error('#DEPTH!');
    let left = this.parseUnary(depth + 1);
    while (this.peek().kind === 'op' && ['*', '/'].includes(this.peek().text)) {
      const op = this.consume().text;
      const right = this.parseUnary(depth + 1);
      left = { kind: 'binary', op, left, right };
    }
    return left;
  }

  private parseUnary(depth: number): AstNode {
    if (depth > MAX_AST_DEPTH) throw new Error('#DEPTH!');
    if (this.peek().kind === 'op' && (this.peek().text === '-' || this.peek().text === '+' || this.peek().text === '!')) {
      const op = this.consume().text as '-' | '+' | '!';
      return { kind: 'unary', op, arg: this.parseUnary(depth + 1) };
    }
    return this.parsePrimary(depth + 1);
  }

  private parsePrimary(depth: number): AstNode {
    if (depth > MAX_AST_DEPTH) throw new Error('#DEPTH!');
    const tok = this.peek();

    if (tok.kind === 'number') {
      this.consume();
      const val = Number(tok.text);
      if (!Number.isFinite(val)) throw new Error('#NUM!');
      return { kind: 'number', value: val };
    }

    if (tok.kind === 'string') {
      this.consume();
      return { kind: 'string', value: tok.text };
    }

    if (tok.kind === 'field') {
      this.consume();
      return { kind: 'field', ref: tok.text };
    }

    if (tok.kind === 'lparen') {
      this.consume();
      const inner = this.parseComparison(depth + 1);
      if (this.peek().kind !== 'rparen') {
        throw new Error('#SYNTAX!');
      }
      this.consume();
      return inner;
    }

    if (tok.kind === 'ident') {
      this.consume();
      const upper = tok.text.toUpperCase();
      if (this.peek().kind === 'lparen') {
        this.consume();
        const args: AstNode[] = [];
        if (this.peek().kind !== 'rparen') {
          while (true) {
            args.push(this.parseComparison(depth + 1));
            if (this.peek().kind === 'comma') {
              this.consume();
              continue;
            }
            break;
          }
        }
        if (this.peek().kind !== 'rparen') {
          throw new Error('#SYNTAX!');
        }
        this.consume();
        return { kind: 'call', name: upper, args };
      }
      if (upper === 'TRUE') return { kind: 'boolean', value: true };
      if (upper === 'FALSE') return { kind: 'boolean', value: false };
      throw new Error('#NAME?');
    }

    throw new Error('#SYNTAX!');
  }
}

function toNumber(v: ScalarVal): number {
  if (typeof v === 'number') return Number.isFinite(v) ? v : 0;
  if (typeof v === 'boolean') return v ? 1 : 0;
  if (v === null) return 0;
  const trimmed = v.trim();
  if (!trimmed) return 0;
  const parsed = Number(trimmed);
  if (!Number.isFinite(parsed)) {
    throw new Error('#VALUE!');
  }
  return parsed;
}

function toBoolean(v: ScalarVal): boolean {
  if (typeof v === 'boolean') return v;
  if (typeof v === 'number') return v !== 0;
  if (typeof v === 'string') {
    const trimmed = v.trim().toLowerCase();
    return trimmed.length > 0 && trimmed !== 'false' && trimmed !== '0';
  }
  return false;
}

function toDisplayString(v: ScalarVal): string {
  if (v === null) return '';
  if (typeof v === 'boolean') return v ? 'TRUE' : 'FALSE';
  return String(v);
}

function parseIsoDayUtc(iso: string): number | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso.trim());
  if (!match) return null;
  const y = Number(match[1]);
  const m = Number(match[2]);
  const d = Number(match[3]);
  const ms = Date.UTC(y, m - 1, d);
  return Number.isFinite(ms) ? Math.floor(ms / 86_400_000) : null;
}

export interface FormulaEvalContext {
  readonly fields: readonly FieldDefinition[];
  readonly record: DatasheetRecord;
  readonly allRecords?: readonly DatasheetRecord[];
  readonly visitedFieldIds?: ReadonlySet<string>;
}

function resolveField(fields: readonly FieldDefinition[], ref: string): FieldDefinition | undefined {
  const needle = ref.trim().toLowerCase();
  return fields.find(
    (f) =>
      f.id.toLowerCase() === needle ||
      f.name.toLowerCase() === needle ||
      (f.nameZh && f.nameZh.toLowerCase() === needle),
  );
}

function resolveCellScalar(
  field: FieldDefinition,
  raw: CellValue | undefined,
  ctx: FormulaEvalContext,
): ScalarVal {
  if (field.type === 'Formula') {
    if (!field.formulaExpression) return null;
    if (ctx.visitedFieldIds?.has(field.id)) {
      throw new Error('#CYCLE!');
    }
    const nextVisited = new Set(ctx.visitedFieldIds ?? []);
    nextVisited.add(field.id);
    const nested = evaluateFormula(field.formulaExpression, {
      ...ctx,
      visitedFieldIds: nextVisited,
    });
    if (!nested.ok) throw new Error(nested.error ?? '#ERR!');
    return nested.value;
  }

  if (raw === undefined || raw === null) return null;

  if (field.type === 'SingleSelect' && typeof raw === 'string') {
    const opt = field.options?.find((o) => o.id === raw || o.name === raw);
    return opt?.name ?? raw;
  }

  if (Array.isArray(raw)) {
    if (field.type === 'MultiSelect') {
      return raw
        .map((id) => field.options?.find((o) => o.id === id)?.name ?? id)
        .join(', ');
    }
    return raw.length;
  }

  if (typeof raw === 'number' || typeof raw === 'boolean' || typeof raw === 'string') {
    return raw;
  }
  return null;
}

function collectNumericValues(args: readonly AstNode[], ctx: FormulaEvalContext): number[] {
  const nums: number[] = [];
  for (const arg of args) {
    const val = evalAst(arg, ctx);
    if (val === null || val === '') continue;
    nums.push(toNumber(val));
  }
  return nums;
}

function evalAst(node: AstNode, ctx: FormulaEvalContext): ScalarVal {
  switch (node.kind) {
    case 'number':
      return node.value;
    case 'string':
      return node.value;
    case 'boolean':
      return node.value;
    case 'field': {
      const field = resolveField(ctx.fields, node.ref);
      if (!field) {
        throw new Error('#FIELD?');
      }
      return resolveCellScalar(field, ctx.record.cells[field.id], ctx);
    }
    case 'unary': {
      const v = evalAst(node.arg, ctx);
      if (node.op === '-') return -toNumber(v);
      if (node.op === '+') return toNumber(v);
      return !toBoolean(v);
    }
    case 'binary': {
      const l = evalAst(node.left, ctx);
      const r = evalAst(node.right, ctx);
      switch (node.op) {
        case '+':
          if (typeof l === 'string' && typeof r === 'string') return l + r;
          return toNumber(l) + toNumber(r);
        case '-':
          return toNumber(l) - toNumber(r);
        case '*':
          return toNumber(l) * toNumber(r);
        case '/': {
          const denom = toNumber(r);
          if (denom === 0) throw new Error('#DIV/0!');
          return toNumber(l) / denom;
        }
        case '&':
          return toDisplayString(l) + toDisplayString(r);
        case '=':
        case '==':
          if (typeof l === 'number' || typeof r === 'number') {
            if (l === null || r === null) return l === r;
            return toNumber(l) === toNumber(r);
          }
          return toDisplayString(l).toLowerCase() === toDisplayString(r).toLowerCase();
        case '!=':
        case '<>':
          if (typeof l === 'number' || typeof r === 'number') {
            if (l === null || r === null) return l !== r;
            return toNumber(l) !== toNumber(r);
          }
          return toDisplayString(l).toLowerCase() !== toDisplayString(r).toLowerCase();
        case '<':
          return toNumber(l) < toNumber(r);
        case '<=':
          return toNumber(l) <= toNumber(r);
        case '>':
          return toNumber(l) > toNumber(r);
        case '>=':
          return toNumber(l) >= toNumber(r);
        default:
          throw new Error('#OP!');
      }
    }
    case 'call': {
      switch (node.name) {
        case 'SUM': {
          const nums = collectNumericValues(node.args, ctx);
          return nums.reduce((acc, v) => acc + v, 0);
        }
        case 'AVG':
        case 'AVERAGE': {
          const nums = collectNumericValues(node.args, ctx);
          if (nums.length === 0) return 0;
          return nums.reduce((acc, v) => acc + v, 0) / nums.length;
        }
        case 'MIN': {
          const nums = collectNumericValues(node.args, ctx);
          return nums.length === 0 ? 0 : Math.min(...nums);
        }
        case 'MAX': {
          const nums = collectNumericValues(node.args, ctx);
          return nums.length === 0 ? 0 : Math.max(...nums);
        }
        case 'IF': {
          if (node.args.length < 2) throw new Error('#ARGS!');
          const cond = toBoolean(evalAst(node.args[0]!, ctx));
          if (cond) return evalAst(node.args[1]!, ctx);
          return node.args[2] ? evalAst(node.args[2], ctx) : '';
        }
        case 'ROUND': {
          if (node.args.length < 1) throw new Error('#ARGS!');
          const num = toNumber(evalAst(node.args[0]!, ctx));
          const digits = node.args[1] ? Math.max(0, Math.min(8, Math.floor(toNumber(evalAst(node.args[1], ctx))))) : 0;
          const factor = 10 ** digits;
          return Math.round((num + Number.EPSILON) * factor) / factor;
        }
        case 'ABS': {
          if (node.args.length < 1) throw new Error('#ARGS!');
          return Math.abs(toNumber(evalAst(node.args[0]!, ctx)));
        }
        case 'LEN': {
          if (node.args.length < 1) throw new Error('#ARGS!');
          return toDisplayString(evalAst(node.args[0]!, ctx)).length;
        }
        case 'CONCAT': {
          return node.args.map((arg) => toDisplayString(evalAst(arg, ctx))).join('');
        }
        case 'COALESCE': {
          for (const arg of node.args) {
            const val = evalAst(arg, ctx);
            if (val !== null && val !== '') return val;
          }
          return '';
        }
        case 'DAYS': {
          if (node.args.length < 2) throw new Error('#ARGS!');
          const endStr = toDisplayString(evalAst(node.args[0]!, ctx));
          const startStr = toDisplayString(evalAst(node.args[1]!, ctx));
          const endDay = parseIsoDayUtc(endStr);
          const startDay = parseIsoDayUtc(startStr);
          if (endDay === null || startDay === null) return 0;
          return endDay - startDay;
        }
        default:
          throw new Error('#NAME?');
      }
    }
  }
}

export function formatFormulaValue(
  value: ScalarVal,
  field?: Pick<FieldDefinition, 'unit' | 'precision'>,
): string {
  if (value === null) return '—';
  if (typeof value === 'boolean') return value ? 'TRUE' : 'FALSE';
  if (typeof value === 'number') {
    const formatted =
      typeof field?.precision === 'number'
        ? value.toFixed(field.precision)
        : Number.isInteger(value)
          ? String(value)
          : String(Math.round(value * 100) / 100);
    return field?.unit ? `${formatted}${field.unit}` : formatted;
  }
  return field?.unit ? `${value}${field.unit}` : value;
}

/**
 * Safely evaluates a deterministic spreadsheet formula expression without `eval` or `Function`.
 */
export function evaluateFormula(
  expression: string,
  ctx: FormulaEvalContext,
  fieldHint?: Pick<FieldDefinition, 'unit' | 'precision'>,
): FormulaEvalResult {
  const trimmed = expression.trim();
  if (!trimmed) {
    return { ok: true, value: null, formatted: '—' };
  }
  try {
    const tokens = tokenize(trimmed.startsWith('=') ? trimmed.slice(1) : trimmed);
    const ast = new FormulaParser(tokens).parse();
    const value = evalAst(ast, ctx);
    return {
      ok: true,
      value,
      formatted: formatFormulaValue(value, fieldHint),
    };
  } catch (err) {
    const code = err instanceof Error && err.message.startsWith('#') ? err.message : '#ERR!';
    return {
      ok: false,
      value: null,
      formatted: code,
      error: code,
    };
  }
}

export function evaluateRecordFormulas(
  datasheet: Datasheet,
  record: DatasheetRecord,
): Record<string, FormulaEvalResult> {
  const results: Record<string, FormulaEvalResult> = {};
  for (const field of datasheet.fields) {
    if (field.type === 'Formula') {
      results[field.id] = evaluateFormula(
        field.formulaExpression ?? '',
        {
          fields: datasheet.fields,
          record,
          allRecords: datasheet.records,
          visitedFieldIds: new Set([field.id]),
        },
        field,
      );
    }
  }
  return results;
}
