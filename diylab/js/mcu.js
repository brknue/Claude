/* DIYLab — microcontroller: a small Arduino-style C compiler and runtime.
 * Source code is tokenised and parsed into a tree, then turned into JavaScript generator
 * functions. Only names from the user's program (prefixed v_/f_), numbers and JSON-quoted
 * strings reach the generated code, so a program can never touch the page, storage or network.
 * delay() and long loops yield back to the simulator, so the page never freezes.
 */
(function () {
  'use strict';
  var DL = window.DL = window.DL || {};

  var TYPES = { void: 'v', int: 'i', long: 'i', short: 'i', byte: 'i', char: 'i', word: 'i', bool: 'i', boolean: 'i', unsigned: 'i', signed: 'i', size_t: 'i',
    uint8_t: 'i', int8_t: 'i', uint16_t: 'i', int16_t: 'i', uint32_t: 'i', int32_t: 'i', float: 'f', double: 'f', String: 's' };
  var QUAL = { const: 1, static: 1, volatile: 1, unsigned: 1, signed: 1 };
  var CONST = { HIGH: [1, 'i'], LOW: [0, 'i'], INPUT: [0, 'i'], OUTPUT: [1, 'i'], INPUT_PULLUP: [2, 'i'], LED_BUILTIN: [13, 'i'], true: [1, 'i'], false: [0, 'i'],
    A0: [14, 'i'], A1: [15, 'i'], A2: [16, 'i'], A3: [17, 'i'], A4: [18, 'i'], A5: [19, 'i'], PI: [Math.PI, 'f'], HALF_PI: [Math.PI / 2, 'f'], TWO_PI: [Math.PI * 2, 'f'],
    DEC: [10, 'i'], HEX: [16, 'i'], BIN: [2, 'i'], OCT: [8, 'i'], NULL: [0, 'i'] };
  // builtin name -> [min args, max args, result type]
  var BUILTIN = { pinMode: [2, 2, 'v'], digitalWrite: [2, 2, 'v'], digitalRead: [1, 1, 'i'], analogWrite: [2, 2, 'v'], analogRead: [1, 1, 'i'],
    millis: [0, 0, 'i'], micros: [0, 0, 'i'], map: [5, 5, 'i'], constrain: [3, 3, '?'], min: [2, 2, '?'], max: [2, 2, '?'], abs: [1, 1, '?'], sq: [1, 1, '?'],
    sqrt: [1, 1, 'f'], pow: [2, 2, 'f'], sin: [1, 1, 'f'], cos: [1, 1, 'f'], tan: [1, 1, 'f'], atan2: [2, 2, 'f'], exp: [1, 1, 'f'], log: [1, 1, 'f'], floor: [1, 1, 'f'], ceil: [1, 1, 'f'], round: [1, 1, 'i'],
    random: [1, 2, 'i'], randomSeed: [1, 1, 'v'], tone: [2, 3, 'v'], noTone: [1, 1, 'v'], servoWrite: [2, 2, 'v'], bitRead: [2, 2, 'i'], String: [0, 1, 's'], int: [1, 1, 'i'], float: [1, 1, 'f'], long: [1, 1, 'i'], byte: [1, 1, 'i'] };
  var SERIAL = { begin: [1, 2, 'v'], print: [1, 2, 'v'], println: [0, 2, 'v'], available: [0, 0, 'i'], read: [0, 0, 'i'], write: [1, 1, 'v'] };

  function CErr(msg, line) { this.msg = msg; this.line = line; }

  /* ---------- tokenizer ---------- */
  function lex(src) {
    var toks = [], i = 0, line = 1, n = src.length;
    var P3 = ['<<=', '>>='], P2 = ['==', '!=', '<=', '>=', '&&', '||', '++', '--', '+=', '-=', '*=', '/=', '%=', '&=', '|=', '^=', '<<', '>>', '->', '::'];
    while (i < n) {
      var c = src[i];
      if (c === '\n') { line++; i++; continue; }
      if (/\s/.test(c)) { i++; continue; }
      if (c === '/' && src[i + 1] === '/') { while (i < n && src[i] !== '\n') i++; continue; }
      if (c === '/' && src[i + 1] === '*') { i += 2; while (i < n && !(src[i] === '*' && src[i + 1] === '/')) { if (src[i] === '\n') line++; i++; } i += 2; continue; }
      if (c === '#') {
        var start = i; while (i < n && src[i] !== '\n') i++;
        var dir = src.slice(start, i).trim(), m = /^#define\s+([A-Za-z_]\w*)\s+(.+)$/.exec(dir);
        if (m) toks.push({ t: 'define', v: m[1], body: m[2].replace(/\/\/.*$/, '').trim(), line: line });
        else if (!/^#(include|pragma|ifndef|ifdef|endif|define)/.test(dir)) throw new CErr('Unknown directive ' + dir.split(/\s/)[0], line);
        continue;
      }
      if (/[A-Za-z_]/.test(c)) { var s = i; while (i < n && /\w/.test(src[i] || '')) i++; toks.push({ t: 'id', v: src.slice(s, i), line: line }); continue; }
      if (/[0-9]/.test(c) || (c === '.' && /[0-9]/.test(src[i + 1] || ''))) {
        s = i; var num;
        if (c === '0' && /[xX]/.test(src[i + 1] || '')) { i += 2; while (/[0-9a-fA-F]/.test(src[i] || '')) i++; num = parseInt(src.slice(s + 2, i), 16); toks.push({ t: 'num', v: num, f: false, line: line }); }
        else if (c === '0' && /[bB]/.test(src[i + 1] || '')) { i += 2; while (/[01]/.test(src[i] || '')) i++; num = parseInt(src.slice(s + 2, i), 2); toks.push({ t: 'num', v: num, f: false, line: line }); }
        else {
          while (/[0-9]/.test(src[i] || '')) i++;
          var isF = false;
          if (src[i] === '.') { isF = true; i++; while (/[0-9]/.test(src[i] || '')) i++; }
          if (/[eE]/.test(src[i] || '')) { isF = true; i++; if (/[+-]/.test(src[i] || '')) i++; while (/[0-9]/.test(src[i] || '')) i++; }
          num = parseFloat(src.slice(s, i));
          if (/[fF]/.test(src[i] || '')) { isF = true; i++; }
          while (/[uUlL]/.test(src[i] || '')) i++;
          toks.push({ t: 'num', v: num, f: isF, line: line });
        }
        continue;
      }
      if (c === '"') {
        s = ++i; var str = '';
        while (i < n && src[i] !== '"') { if (src[i] === '\\') { i++; str += { n: '\n', t: '\t', r: '', '"': '"', '\\': '\\', '0': '' }[src[i]] || src[i]; } else { if (src[i] === '\n') throw new CErr('Missing closing "', line); str += src[i]; } i++; }
        if (i >= n) throw new CErr('Missing closing "', line);
        i++; toks.push({ t: 'str', v: str, line: line }); continue;
      }
      if (c === "'") {
        var ch = src[i + 1], adv = 3;
        if (ch === '\\') { ch = { n: '\n', t: '\t', '0': '\0', "'": "'", '\\': '\\' }[src[i + 2]] || src[i + 2]; adv = 4; }
        if (src[i + adv - 1] !== "'") throw new CErr("Bad character literal", line);
        toks.push({ t: 'num', v: ch.charCodeAt(0), f: false, line: line }); i += adv; continue;
      }
      var three = src.substr(i, 3), two = src.substr(i, 2);
      if (P3.indexOf(three) >= 0) { toks.push({ t: 'op', v: three, line: line }); i += 3; continue; }
      if (P2.indexOf(two) >= 0) { toks.push({ t: 'op', v: two, line: line }); i += 2; continue; }
      if ('+-*/%<>=!&|^~?:;,.(){}[]'.indexOf(c) >= 0) { toks.push({ t: 'op', v: c, line: line }); i++; continue; }
      throw new CErr('Unexpected character "' + c + '"', line);
    }
    toks.push({ t: 'eof', v: '', line: line });
    return toks;
  }

  /* ---------- parser + code generator (single pass, typed) ---------- */
  function compile(src) {
    var toks, pos = 0, out = [], staticN = 0, globalInitExtra = [], defines = {}, globals = {}, funcs = {}, scopes = [], curFn = null, loopDepth = 0, switchDepth = 0;
    try { toks = lex(src); } catch (e) { if (e instanceof CErr) return { err: e }; throw e; }
    // expand #define NAME constant (numbers/identifiers/simple expressions) by re-lexing their bodies
    var expanded = [];
    for (var q = 0; q < toks.length; q++) {
      var tk = toks[q];
      if (tk.t === 'define') { try { defines[tk.v] = lex(tk.body).slice(0, -1).map(function (x) { x.line = tk.line; return x; }); } catch (e) { return { err: new CErr('Bad #define', tk.line) }; } continue; }
      if (tk.t === 'id' && defines[tk.v]) { defines[tk.v].forEach(function (x) { expanded.push({ t: x.t, v: x.v, f: x.f, line: tk.line }); }); continue; }
      expanded.push(tk);
    }
    toks = expanded;

    function peek(o) { return toks[pos + (o || 0)]; }
    function next() { return toks[pos++]; }
    function is(v, o) { var t = peek(o); return t.t === 'op' && t.v === v; }
    function isId(v, o) { var t = peek(o); return t.t === 'id' && t.v === v; }
    function expect(v) { var t = next(); if (t.v !== v || (t.t !== 'op' && t.t !== 'id')) throw new CErr('Expected "' + v + '" but found "' + (t.v || 'end of code') + '"', t.line); return t; }
    function line() { return peek().line; }
    function isType(o) { var t = peek(o); return t.t === 'id' && (TYPES[t.v] !== undefined || QUAL[t.v]); }
    function parseType() {
      var ty = null, any = false;
      while (peek().t === 'id' && (QUAL[peek().v] || TYPES[peek().v] !== undefined)) {
        var w = next().v; any = true;
        if (TYPES[w] !== undefined && w !== 'unsigned' && w !== 'signed') ty = TYPES[w];
      }
      if (!any) throw new CErr('Expected a type', line());
      if (is('*')) { next(); ty = 's'; }
      return ty || 'i';
    }
    function lookup(name) {
      for (var i = scopes.length - 1; i >= 0; i--) if (scopes[i][name]) return scopes[i][name];
      return globals[name];
    }
    function declare(name, info, ln) {
      if (CONST[name] || BUILTIN[name] || name === 'Serial') throw new CErr('"' + name + '" is a reserved name', ln);
      var sc = scopes.length ? scopes[scopes.length - 1] : globals;
      if (sc[name] && scopes.length) throw new CErr('"' + name + '" is already declared here', ln);
      sc[name] = info;
    }
    function conv(code, from, to) {
      if (to === 'i' && from === 'f') return '$i(' + code + ')';
      if (to === 'i' && from === 's') return '$n(' + code + ')';
      return code;
    }

    // expressions return [code, type]
    function expr() { return assign(); }
    var ASSIGN = { '=': 1, '+=': 1, '-=': 1, '*=': 1, '/=': 1, '%=': 1, '&=': 1, '|=': 1, '^=': 1, '<<=': 1, '>>=': 1 };
    function assign() {
      var start = pos, lhs = ternary();
      if (peek().t === 'op' && ASSIGN[peek().v]) {
        var opT = next(), op = opT.v;
        if (!lhs.lv) throw new CErr('Cannot assign to this', opT.line);
        var rhs = assign(), ty = lhs[1], code, tgt = lhs.raw || lhs[0];
        if (op === '=') code = tgt + '=' + conv(rhs[0], rhs[1], ty);
        else {
          var bop = op.slice(0, -1), r = binop(bop, [lhs[0], ty], rhs, opT.line);
          code = tgt + '=' + conv(r[0], r[1], ty);
        }
        return ['(' + code + ')', ty];
      }
      return lhs;
    }
    function ternary() {
      var c = lor();
      if (is('?')) { next(); var a = expr(); expect(':'); var b = ternary(); return ['(' + c[0] + '?' + a[0] + ':' + b[0] + ')', a[1] === 'f' || b[1] === 'f' ? 'f' : a[1]]; }
      return c;
    }
    var LEVELS = [['||'], ['&&'], ['|'], ['^'], ['&'], ['==', '!='], ['<', '>', '<=', '>='], ['<<', '>>'], ['+', '-'], ['*', '/', '%']];
    function lor() { return level(0); }
    function level(k) {
      if (k >= LEVELS.length) return unary();
      var l = level(k + 1);
      while (peek().t === 'op' && LEVELS[k].indexOf(peek().v) >= 0) {
        var opT = next(), r = level(k + 1);
        l = binop(opT.v, l, r, opT.line);
      }
      return l;
    }
    function binop(op, l, r, ln) {
      var fl = l[1] === 'f' || r[1] === 'f', st = l[1] === 's' || r[1] === 's';
      switch (op) {
        case '+': return ['(' + l[0] + '+' + r[0] + ')', st ? 's' : fl ? 'f' : 'i'];
        case '-': case '*': return ['(' + l[0] + op + r[0] + ')', fl ? 'f' : 'i'];
        case '/': return fl ? ['(' + l[0] + '/' + r[0] + ')', 'f'] : ['$div(' + l[0] + ',' + r[0] + ')', 'i'];
        case '%': return ['$mod(' + l[0] + ',' + r[0] + ')', 'i'];
        case '&&': case '||': return ['((' + l[0] + ')' + op + '(' + r[0] + ')?1:0)', 'i'];
        case '==': return ['(' + l[0] + '==' + r[0] + '?1:0)', 'i'];
        case '!=': return ['(' + l[0] + '!=' + r[0] + '?1:0)', 'i'];
        case '<': case '>': case '<=': case '>=': return ['(' + l[0] + op + r[0] + '?1:0)', 'i'];
        case '&': case '|': case '^': case '<<': return ['(' + l[0] + op + r[0] + ')', 'i'];
        case '>>': return ['(' + l[0] + '>>' + r[0] + ')', 'i'];
      }
      throw new CErr('Unknown operator ' + op, ln);
    }
    function unary() {
      var t = peek();
      if (t.t === 'op') {
        if (t.v === '!') { next(); var a = unary(); return ['(' + a[0] + '?0:1)', 'i']; }
        if (t.v === '-') { next(); a = unary(); return ['(-' + a[0] + ')', a[1]]; }
        if (t.v === '+') { next(); return unary(); }
        if (t.v === '~') { next(); a = unary(); return ['(~' + a[0] + ')', 'i']; }
        if (t.v === '++' || t.v === '--') { next(); a = unary(); if (!a.lv) throw new CErr('Cannot change this', t.line); return ['(' + (a.raw || a[0]) + t.v[0] + '=1)', a[1]]; }
        if (t.v === '(' && isType(1)) {
          // cast
          next(); var ty = parseType(); expect(')'); a = unary(); return [conv(a[0], a[1], ty), ty];
        }
      }
      return postfix();
    }
    function postfix() {
      var e = primary();
      for (;;) {
        if (is('[')) {
          var ln = next().line; if (!e.arr) throw new CErr('This is not an array', ln);
          var ix = expr(); expect(']');
          var ref = e[0] + '[$i(' + ix[0] + ')]';
          e = { 0: '(' + ref + '??0)', 1: e[1], lv: true, raw: ref, length: 2 };
        } else if (is('++') || is('--')) {
          var op = next(); if (!e.lv) throw new CErr('Cannot change this', op.line);
          var tg = e.raw || e[0];
          e = ['((' + tg + op.v[0] + '=1)' + (op.v[0] === '+' ? '-1' : '+1') + ')', e[1]];
        } else break;
      }
      return e;
    }
    function primary() {
      var t = next();
      if (t.t === 'num') return [String(t.v), t.f ? 'f' : 'i'];
      if (t.t === 'str') return [JSON.stringify(t.v).replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029'), 's'];
      if (t.t === 'op' && t.v === '(') { var e = expr(); expect(')'); return ['(' + e[0] + ')', e[1]]; }
      if (t.t === 'id') {
        var name = t.v;
        if (name === 'Serial') {
          expect('.'); var m = next();
          if (m.t !== 'id' || !SERIAL[m.v]) throw new CErr('Serial has no "' + m.v + '"', m.line);
          var args = callArgs(SERIAL[m.v], 'Serial.' + m.v, m.line);
          if (m.v === 'print' || m.v === 'println') {
            var a0 = args[0] ? (args[0][1] === 'f' ? '$.pf(' + args[0][0] + ',' + (args[1] ? args[1][0] : 2) + ')' : args[1] ? '$.pb(' + args[0][0] + ',' + args[1][0] + ')' : args[0][0]) : '""';
            return ['$.print(' + a0 + ',' + (m.v === 'println' ? 1 : 0) + ')', 'v'];
          }
          if (m.v === 'write') return ['$.print(String.fromCharCode(' + args[0][0] + '),0)', 'v'];
          return ['$.s_' + m.v + '()', SERIAL[m.v][2]];
        }
        if (is('(')) {
          if (name === 'delay') { var da = callArgs([1, 1], name, t.line); return ['(yield $.dl(' + da[0][0] + '))', 'v']; }
          if (name === 'delayMicroseconds') { da = callArgs([1, 1], name, t.line); return ['(yield $.dl((' + da[0][0] + ')/1000))', 'v']; }
          if (funcs[name]) {
            var f = funcs[name], fa = callArgs([f.params.length, f.params.length], name, t.line);
            return ['(yield* f_' + name + '(' + fa.map(function (a, i) { return conv(a[0], a[1], f.params[i].t); }).join(',') + '))', f.t];
          }
          if (BUILTIN[name]) {
            var bi = BUILTIN[name], ba = callArgs(bi, name, t.line), ty = bi[2];
            if (ty === '?') ty = ba.some(function (a) { return a[1] === 'f'; }) ? 'f' : 'i';
            if (name === 'int' || name === 'long' || name === 'byte') return ['$i(' + ba[0][0] + ')', 'i'];
            if (name === 'float') return ['(+' + ba[0][0] + ')', 'f'];
            if (name === 'String') return ['String(' + (ba[0] ? ba[0][0] : '""') + ')', 's'];
            return ['$.' + name + '(' + ba.map(function (a) { return a[0]; }).join(',') + ')', ty];
          }
          throw new CErr('Unknown function "' + name + '"', t.line);
        }
        if (CONST[name]) return [String(CONST[name][0]), CONST[name][1]];
        var info = lookup(name);
        if (!info) throw new CErr('"' + name + '" was not declared', t.line);
        var r = [info.js || 'v_' + name, info.t]; r.lv = !info.c; r.arr = info.arr; return r;
      }
      throw new CErr('Unexpected "' + (t.v || 'end of code') + '"', t.line);
    }
    function callArgs(spec, name, ln) {
      expect('(');
      var args = [];
      if (!is(')')) { do { args.push(expr()); } while (is(',') && next()); }
      expect(')');
      if (args.length < spec[0] || args.length > spec[1]) throw new CErr(name + '() takes ' + (spec[0] === spec[1] ? spec[0] : spec[0] + '–' + spec[1]) + ' argument(s)', ln);
      return args;
    }

    /* ---------- statements ---------- */
    function declaration(isGlobal) {
      var ln = line(), isConst = isId('const'), isStatic = !isGlobal && isId('static'), ty = parseType(), parts = [], statics = [];
      do {
        var nm = next(); if (nm.t !== 'id') throw new CErr('Expected a name', nm.line);
        var info = { t: ty, c: isConst }, init = null;
        if (is('[')) {
          next(); var size = null; if (!is(']')) size = expr(); expect(']'); info.arr = true; info.c = false;
          if (is('[')) throw new CErr('Arrays with more than one dimension are not supported', nm.line);
          if (is('=')) {
            next(); expect('{'); var items = [];
            if (!is('}')) { do { if (is('}')) break; var it = expr(); items.push(conv(it[0], it[1], ty)); } while (is(',') && next()); }
            expect('}');
            init = size ? '$arr(' + size[0] + ',[' + items.join(',') + '])' : '[' + items.join(',') + ']';
          } else init = '$arr(' + (size ? size[0] : 0) + ',[])';
        } else if (is('=')) { next(); var e = expr(); init = conv(e[0], e[1], ty); }
        else init = ty === 's' ? '""' : '0';
        if (isStatic) { info.js = 'v_' + nm.v + '__s' + (staticN++); info.c = false; declare(nm.v, info, nm.line); globalInitExtra.push([info.js, init]); continue; }
        declare(nm.v, info, nm.line);
        parts.push(['v_' + nm.v, init]);
      } while (is(',') && next());
      expect(';');
      if (isGlobal) return parts;
      if (!parts.length) return ';';
      return 'let ' + parts.map(function (p) { return p[0] + '=' + p[1]; }).join(',') + ';';
    }
    function block() {
      expect('{'); scopes.push({});
      var code = [];
      while (!is('}')) { if (peek().t === 'eof') throw new CErr('Missing "}"', line()); code.push(statement()); }
      next(); scopes.pop();
      return '{' + code.join('\n') + '}';
    }
    function body() { if (is('{')) return block(); scopes.push({}); var s = statement(); scopes.pop(); return '{' + s + '}'; }
    var BUDGET = 'if(--$.b<0)yield 0;';
    function statement() {
      var t = peek();
      if (t.t === 'op' && t.v === '{') return block();
      if (t.t === 'op' && t.v === ';') { next(); return ';'; }
      if (t.t === 'id') {
        switch (t.v) {
          case 'if': {
            next(); expect('('); var c = expr(); expect(')'); var a = body(), s = 'if(' + c[0] + ')' + a;
            if (isId('else')) { next(); s += 'else ' + body(); }
            return s;
          }
          case 'while': { next(); expect('('); c = expr(); expect(')'); loopDepth++; a = body(); loopDepth--; return 'while(' + c[0] + '){' + BUDGET + a + '}'; }
          case 'do': { next(); loopDepth++; a = body(); loopDepth--; if (!isId('while')) throw new CErr('Expected "while"', line()); next(); expect('('); c = expr(); expect(')'); expect(';'); return 'do{' + BUDGET + a + '}while(' + c[0] + ');'; }
          case 'for': {
            next(); expect('('); scopes.push({});
            var init = '';
            if (is(';')) next(); else if (isType()) init = declaration(false).replace(/;$/, ''); else { init = expr()[0]; expect(';'); }
            var cond = is(';') ? '1' : expr()[0]; expect(';');
            var upd = is(')') ? '' : expr()[0]; expect(')');
            loopDepth++; a = body(); loopDepth--; scopes.pop();
            return 'for(' + init + ';' + cond + ';' + upd + '){' + BUDGET + a + '}';
          }
          case 'switch': {
            next(); expect('('); c = expr(); expect(')'); expect('{'); scopes.push({}); switchDepth++;
            var sw = 'switch(' + conv(c[0], c[1], 'i') + '){';
            while (!is('}')) {
              if (isId('case')) { next(); var cv = ternary(); expect(':'); sw += 'case ' + cv[0] + ':'; }
              else if (isId('default')) { next(); expect(':'); sw += 'default:'; }
              else { if (peek().t === 'eof') throw new CErr('Missing "}"', line()); sw += statement(); }
            }
            next(); scopes.pop(); switchDepth--;
            return sw + '}';
          }
          case 'break': next(); expect(';'); if (!loopDepth && !switchDepth) throw new CErr('"break" outside a loop', t.line); return 'break;';
          case 'continue': next(); expect(';'); if (!loopDepth) throw new CErr('"continue" outside a loop', t.line); return 'continue;';
          case 'return': {
            next(); if (is(';')) { next(); return 'return;'; }
            var r = expr(); expect(';'); return 'return ' + conv(r[0], r[1], curFn.t) + ';';
          }
        }
        if (isType()) return declaration(false);
      }
      var e = expr(); expect(';'); return e[0] + ';';
    }

    /* ---------- top level: first find function signatures, then compile ---------- */
    try {
      // pass 1: signatures
      var save = pos;
      while (peek().t !== 'eof') {
        if (isType()) {
          var p0 = pos, rt = parseType(), nm = next();
          if (nm.t === 'id' && is('(')) {
            next(); var params = [];
            if (!is(')')) {
              if (isId('void') && is(')', 1)) next();
              else do { var pt = parseType(), pn = next(); if (pn.t !== 'id') throw new CErr('Expected a parameter name', pn.line); var isArr = false; if (is('[')) { next(); expect(']'); isArr = true; } params.push({ n: pn.v, t: pt, arr: isArr }); } while (is(',') && next());
            }
            expect(')');
            if (funcs[nm.v]) throw new CErr('Function "' + nm.v + '" is defined twice', nm.line);
            if (BUILTIN[nm.v] || CONST[nm.v]) throw new CErr('"' + nm.v + '" is a reserved name', nm.line);
            funcs[nm.v] = { t: rt, params: params };
            if (is(';')) { next(); continue; }
            // skip body
            var depth = 0;
            do { var tk2 = next(); if (tk2.t === 'eof') throw new CErr('Missing "}"', tk2.line); if (tk2.v === '{' && tk2.t === 'op') depth++; if (tk2.v === '}' && tk2.t === 'op') depth--; } while (depth > 0);
            continue;
          }
          pos = p0;
          while (!is(';')) { if (peek().t === 'eof') throw new CErr('Missing ";"', line()); next(); }
          next(); continue;
        }
        throw new CErr('Unexpected "' + peek().v + '" — expected a declaration or function', line());
      }
      pos = save;
      var globalInit = [], fnCode = [];
      while (peek().t !== 'eof') {
        var p1 = pos; parseType(); var nm2 = next();
        if (is('(')) {
          pos = p1; parseType(); next(); expect('(');
          var f = funcs[nm2.v];
          while (!is(')')) next();
          next();
          if (is(';')) { next(); continue; }
          curFn = f; scopes.push({});
          f.params.forEach(function (pp) { declare(pp.n, { t: pp.t, arr: pp.arr }, nm2.line); });
          loopDepth = 0;
          var bd = block();
          scopes.pop();
          fnCode.push('function* f_' + nm2.v + '(' + f.params.map(function (pp) { return 'v_' + pp.n; }).join(',') + '){' + BUDGET + bd + '}');
        } else {
          pos = p1;
          declaration(true).forEach(function (d) { globalInit.push(d); });
        }
      }
      globalInit = globalInit.concat(globalInitExtra);
      if (!funcs.setup) throw new CErr('Your program needs a "void setup()" function', 1);
      if (!funcs.loop) throw new CErr('Your program needs a "void loop()" function', 1);
      var code = '"use strict";const $i=$.i,$n=$.n,$div=$.div,$mod=$.mod,$arr=$.arr;\n' +
        (globalInit.length ? 'let ' + globalInit.map(function (g) { return g[0]; }).join(',') + ';\n' : '') +
        'function* $init(){' + globalInit.map(function (g) { return g[0] + '=' + g[1] + ';'; }).join('') + '}\n' +
        fnCode.join('\n') + '\nreturn {init:$init,setup:f_setup,loop:f_loop};';
      var factory = new Function('$', code); // eslint-disable-line no-new-func
      return { factory: factory, code: code };
    } catch (e) {
      if (e instanceof CErr) return { err: e };
      if (e instanceof SyntaxError) return { err: new CErr('Could not understand the program (' + e.message + ')', 1) };
      throw e;
    }
  }
  DL.compileMCU = compile;

  /* ---------- runtime ---------- */
  function makeApi(st) {
    var $ = {
      b: 0,
      i: function (x) { x = +x; return isFinite(x) ? Math.trunc(x) : 0; },
      n: function (x) { var v = parseFloat(x); return isFinite(v) ? Math.trunc(v) : 0; },
      div: function (a, b) { return b === 0 ? 0 : Math.trunc(a / b); },
      mod: function (a, b) { a = Math.trunc(a); b = Math.trunc(b); return b === 0 ? 0 : a % b; },
      arr: function (n, init) { n = Math.max(0, Math.min(100000, Math.trunc(n) || 0)); var a = init.slice(); while (a.length < n) a.push(0); return a; },
      dl: function (ms) { ms = +ms; return ms > 0 ? ms : 1e-6; },
      pinMode: function (p, m) { var pm = pinObj(p); pm.mode = m === 1 ? 'out' : m === 2 ? 'pullup' : 'in'; DL.mcuApply(st, p); },
      digitalWrite: function (p, v) { var pm = pinObj(p); if (pm.mode !== 'out') { if (pm.mode === 'in' && v) { pm.mode = 'pullup'; DL.mcuApply(st, p); return; } } pm.val = v ? 1 : 0; pm.tone = 0; DL.mcuApply(st, p); },
      digitalRead: function (p) {
        var pm = pinObj(p), i = DL.MCU_IDX[p];
        if (pm.mode === 'out') return pm.val >= 0.5 ? 1 : 0;
        if (i === undefined || !st.io[p]) return pm.mode === 'pullup' ? 1 : 0;
        return st.ctxV(i) > 2.5 ? 1 : 0;
      },
      analogRead: function (p) {
        if (p >= 0 && p < 6) p += 14;
        var i = DL.MCU_IDX[p];
        if (i === undefined || !st.io[p]) return 0;
        return Math.max(0, Math.min(1023, Math.round(st.ctxV(i) / 5 * 1023)));
      },
      analogWrite: function (p, v) { var pm = pinObj(p); pm.mode = 'out'; pm.val = Math.max(0, Math.min(255, +v || 0)) / 255; pm.tone = 0; DL.mcuApply(st, p); },
      servoWrite: function (p, a) { $.analogWrite(p, Math.max(0, Math.min(180, +a || 0)) / 180 * 255); },
      tone: function (p, f) { var pm = pinObj(p); pm.mode = 'out'; pm.val = 1; pm.tone = +f || 0; DL.mcuApply(st, p); },
      noTone: function (p) { var pm = pinObj(p); pm.val = 0; pm.tone = 0; DL.mcuApply(st, p); },
      millis: function () { return Math.floor((st.now - st.t0) * 1000); },
      micros: function () { return Math.floor((st.now - st.t0) * 1e6); },
      map: function (x, a, b, c, d) { return b === a ? c : Math.trunc((x - a) * (d - c) / (b - a)) + c; },
      constrain: function (x, a, b) { return x < a ? a : x > b ? b : x; },
      min: Math.min, max: Math.max, abs: Math.abs, sq: function (x) { return x * x; },
      sqrt: Math.sqrt, pow: Math.pow, sin: Math.sin, cos: Math.cos, tan: Math.tan, atan2: Math.atan2, exp: Math.exp, log: Math.log, floor: Math.floor, ceil: Math.ceil, round: Math.round,
      random: function (a, b) { if (b === undefined) { b = a; a = 0; } return Math.floor(a + Math.random() * (b - a)); },
      randomSeed: function () {},
      bitRead: function (x, n) { return (x >> n) & 1; },
      pf: function (x, d) { return (+x).toFixed(Math.max(0, Math.min(10, d | 0))); },
      pb: function (x, base) { return base === 10 || !base ? String(x) : (Math.trunc(x) >>> 0).toString(base).toUpperCase(); },
      print: function (s, nl) { st.serial += String(s) + (nl ? '\n' : ''); if (st.serial.length > 20000) st.serial = st.serial.slice(-15000); st.serialDirty = true; },
      s_begin: function () {}, s_available: function () { return 0; }, s_read: function () { return -1; }
    };
    function pinObj(p) { p = Math.trunc(p); if (!st.pins[p]) st.pins[p] = { mode: 'in', val: 0 }; return st.pins[p]; }
    return $;
  }

  DL.mcuLoad = function (st, code) {
    st.code = code; st.pins = {}; st.serial = ''; st.err = null; st.gen = null; st.phase = 0; st.wake = 0; st.t0 = null; st.running = false; st.prog = null;
    if (st.io) Object.keys(st.io).forEach(function (n) { var s = st.io[n]; s.rs.set(1e9); s.v = 0; });
    var r = compile(code || '');
    if (r.err) { st.err = { line: r.err.line, msg: r.err.msg }; return; }
    try {
      st.api = makeApi(st);
      st.prog = r.factory(st.api);
    } catch (e) { st.err = { line: 1, msg: String(e && e.message || e) }; }
  };

  DL.mcuStep = function (ctx, p, st) {
    if (!st.prog || st.err) { st.running = false; return; }
    if (st.t0 === null) { st.t0 = ctx.t; st.wake = ctx.t; }
    st.running = true; st.now = ctx.t;
    st.ctxV = function (i) { return ctx.v(i); };
    var guard = 0;
    while (ctx.t + 1e-12 >= st.wake && guard++ < 50) {
      if (!st.gen) {
        st.gen = st.phase === 0 ? st.prog.init() : st.phase === 1 ? st.prog.setup() : st.prog.loop();
      }
      st.api.b = 3000;
      var r;
      try { r = st.gen.next(); } catch (e) { st.err = { line: 0, msg: 'Runtime error: ' + (e && e.message || e) }; st.running = false; return; }
      if (r.done) { st.gen = null; if (st.phase < 2) st.phase++; continue; }
      var ms = r.value;
      if (ms > 0) { st.wake = st.wake + ms / 1000; if (st.wake < ctx.t) st.wake = ctx.t; }
      else st.wake = ctx.t + ctx.dt * 0.999;
      break;
    }
  };
})();
