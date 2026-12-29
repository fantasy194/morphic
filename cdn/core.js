/*! Morphic v0.10.1 | MIT License

MIT License

Copyright (c) 2026 fantasy194 and Morphic contributors

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
*/
// src/core/geometry.ts
function e(e, t, n) {
	return ![
		e,
		t,
		n
	].every(Number.isFinite) || e <= 0 || t <= 0 || n < 0 ? 0 : Math.sqrt(e * e + 2 * e * n) + Math.sqrt(t * t + 2 * t * n);
}
function t(e, t, n, r, i, a, o) {
	if (![
		e,
		t,
		n,
		r,
		i,
		a,
		o
	].every(Number.isFinite) || n <= 0 || a <= 0 || o <= 0) return null;
	let s = r - e, c = i - t, l = Math.hypot(s, c);
	if (l <= Math.abs(n - a) + .001) return null;
	let u = n + o, d = a + o;
	if (l >= u + d) return null;
	let f = (l * l + u * u - d * d) / (2 * l), p = u * u - f * f;
	if (p <= o * o || !Number.isFinite(p)) return null;
	let m = Math.sqrt(p), h = s / l, g = c / l, _ = -g, v = h, y = (n) => ({
		x: e + h * f + n * _ * m,
		y: t + g * f + n * v * m
	}), b = y(-1), x = y(1), S = (e, t, n, r) => ({
		x: e + (r.x - e) * n / (n + o),
		y: t + (r.y - t) * n / (n + o)
	}), C = [
		S(e, t, n, b),
		S(r, i, a, b),
		S(r, i, a, x),
		S(e, t, n, x)
	], w = (e) => Number(e.toFixed(3)), T = (e) => `${w(e.x)} ${w(e.y)}`;
	return {
		d: `M${T(C[0])} A${o} ${o} 0 0 0 ${T(C[1])} L${T(C[2])} A${o} ${o} 0 0 0 ${T(C[3])} Z`,
		h: m,
		neck: 2 * (m - o),
		points: C
	};
}
function n(e, t) {
	return !Number.isFinite(e) || !Number.isFinite(t) || t <= 0 ? 0 : Math.max(0, Math.min(1, 1 - e / t));
}
// src/core/scheduler.ts
var r = /* @__PURE__ */ new Set(), i = null, a = null;
function o() {
	i === null && r.size && typeof globalThis.requestAnimationFrame == "function" && (i = globalThis.requestAnimationFrame(c));
}
function s(e) {
	typeof globalThis.reportError == "function" ? globalThis.reportError(e) : globalThis.setTimeout(() => {
		throw e;
	}, 0);
}
function c(e) {
	i = null;
	let t = a === null ? 0 : Math.max(0, Math.min(.05, (e - a) / 1e3));
	a = e;
	for (let e of [...r]) if (r.has(e)) try {
		e.callback(t);
	} catch (e) {
		s(e);
	}
	r.size ? o() : a = null;
}
function l(e) {
	if (typeof globalThis.requestAnimationFrame != "function") return () => {};
	let t = { callback: e };
	return r.add(t), o(), () => {
		r.delete(t) && (r.size || (i !== null && typeof globalThis.cancelAnimationFrame == "function" && globalThis.cancelAnimationFrame(i), i = null, a = null));
	};
}
// src/core/physics.ts
var u = Object.freeze({
	stiffness: 320,
	damping: .76,
	attraction: .65,
	radius: 16,
	fusionBlur: 4,
	superellipse: 3
});
function d(e = {}) {
	return {
		stiffness: Number.isFinite(e.stiffness) && e.stiffness > 0 ? e.stiffness : u.stiffness,
		damping: Number.isFinite(e.damping) && e.damping >= 0 ? e.damping : u.damping,
		precision: Number.isFinite(e.precision) && e.precision > 0 ? e.precision : .001
	};
}
function f(e, t, n, r = {}) {
	if (![
		e.value,
		e.velocity,
		t,
		n
	].every(Number.isFinite) || n < 0) throw RangeError("Spring values and a nonnegative time step must be finite");
	let { stiffness: i, damping: a, precision: o } = d(r), s = Math.sqrt(i), c = e.value - t, l = c, u = e.velocity, f = n;
	if (f > 0) {
		if (a < 1 - 1e-6) {
			let t = s * Math.sqrt(1 - a * a), n = Math.exp(-a * s * f), r = Math.cos(t * f), o = Math.sin(t * f) / t;
			l = n * (c * r + (e.velocity + a * s * c) * o), u = n * (e.velocity * r - (a * s * e.velocity + i * c) * o);
		} else if (a > 1 + 1e-6) {
			let t = Math.sqrt(a * a - 1), n = -s / (a + t), r = -s * (a + t), i = (e.velocity - r * c) / (n - r), o = c - i, d = i * Math.exp(n * f), p = o * Math.exp(r * f);
			l = d + p, u = n * d + r * p;
		} else {
			let t = Math.exp(-s * f), n = e.velocity + s * c;
			l = t * (c + n * f), u = t * (e.velocity - s * n * f);
		}
	}
	let p = t + l;
	return Math.abs(p - t) <= o && Math.abs(u) <= o * 10 ? {
		value: t,
		velocity: 0,
		settled: !0
	} : {
		value: p,
		velocity: u,
		settled: !1
	};
}
function p(e, t = {}) {
	if (!Number.isFinite(e)) throw RangeError("Initial spring value must be finite");
	m(t);
	let n = e, r = 0, i = e, a = d(t), o = 0, s = null, c = !1, u = /* @__PURE__ */ new Set();
	function p() {
		let e = s;
		s = null, e?.();
	}
	function h() {
		let e = n;
		for (let t of [...u]) u.has(t) && t.callback(e);
	}
	function g(e) {
		if (c) return;
		if (o > 0) {
			if (o -= e, o > 0) return;
			e = -o, o = 0;
		}
		let t = i, s = f({
			value: n,
			velocity: r
		}, t, e, a), l = s.value !== n;
		n = s.value, r = s.velocity, l && h(), s.settled && i === t && p();
	}
	function _(e, t = {}) {
		if (!c) {
			if (!Number.isFinite(e)) throw RangeError("Spring target must be finite");
			if (t.immediate) {
				let t = n !== e;
				i = n = e, r = 0, o = 0, p(), t && h();
			} else i !== e && (i = e, o = Number.isFinite(t.delay) ? Math.max(0, t.delay) / 1e3 : 0, s ||= l(g));
		}
	}
	return {
		get value() {
			return n;
		},
		get velocity() {
			return r;
		},
		get target() {
			return i;
		},
		set: _,
		configure(e) {
			c || (m(e), a = d({
				...a,
				...e
			}));
		},
		subscribe(e) {
			if (c) return () => {};
			let t = { callback: e };
			return u.add(t), () => {
				u.delete(t);
			};
		},
		destroy() {
			c = !0, p(), u.clear();
		}
	};
}
function m(e) {
	if (e.damping !== void 0 && (!Number.isFinite(e.damping) || e.damping <= 0)) throw RangeError("An interactive spring requires positive damping");
}
export { p as createSpring, t as fillet, u as materialDefaults, l as onFrame, n as proximity, f as stepSpring, e as threshold };
