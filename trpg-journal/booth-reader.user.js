// ==UserScript==
// @name         幕间手记 · BOOTH 读取
// @namespace    https://1842a-droid.github.io/coccoc/
// @version      1.2.0
// @updateURL    https://1842a-droid.github.io/coccoc/trpg-journal/booth-reader.user.js
// @downloadURL  https://1842a-droid.github.io/coccoc/trpg-journal/booth-reader.user.js
// @noframes
// @description  在幕间手记中按需读取公开的 BOOTH 商品资料与封面，不使用账号登录信息。
// @match        https://1842a-droid.github.io/coccoc/trpg-journal/*
// @connect      booth.pm
// @connect      booth.pximg.net
// @grant        GM_xmlhttpRequest
// @grant        GM.xmlHttpRequest
// @run-at       document-end
// ==/UserScript==
(function () {
  'use strict';
  const origin = 'https://1842a-droid.github.io';
  if (
    window.top !== window ||
    location.origin !== origin ||
    !/^\/coccoc\/trpg-journal\/(?:index\.html)?$/.test(location.pathname)
  )
    return;
  const request =
    typeof GM_xmlhttpRequest === 'function'
      ? GM_xmlhttpRequest
      : typeof GM !== 'undefined' && typeof GM.xmlHttpRequest === 'function'
        ? GM.xmlHttpRequest.bind(GM)
        : null;
  const root = document.documentElement;
  if (!request) {
    root.dataset.boothReader = 'no-api';
    return;
  }
  if (root.dataset.boothReaderProtocol === '2') return;
  const images = new Map();
  let shopAccess = false,
    until = 0,
    quota = 0,
    active = false;
  function allow(e) {
    if (!e.isTrusted || !e.target?.closest) return;
    let b = e.target.closest('#getItem,#runBatch,#readShop,#bringShop,[data-photo],#fbooth');
    if (!b || !b.closest('dialog[open]') || (e.type === 'keydown' && e.key !== 'Enter')) return;
    const large = ['runBatch', 'readShop', 'bringShop'].includes(b.id);
    until = Date.now() + (large ? 900000 : 65000);
    quota = b.id === 'readShop' ? 80 : b.id === 'bringShop' ? 240 : b.id === 'runBatch' ? 40 : 2;
    shopAccess = b.id === 'readShop';
  }
  document.addEventListener('paste', allow, true);
  document.addEventListener('click', allow, true);
  document.addEventListener('keydown', allow, true);
  function load(url, kind) {
    const pic = kind === '封面';
    const wait = kind === '商品正文' ? 8000 : 18000;
    const site = pic ? 'booth.pximg.net' : 'booth.pm';
    return new Promise((resolve, reject) => {
      let handle,
        done = false;
      function finish(data, error) {
        if (done) return;
        done = true;
        clearTimeout(timer);
        if (error) reject(Error(error));
        else resolve(data);
      }
      const fail = (msg) => finish(null, msg);
      const network = () => fail(kind + '请求失败，请检查网络和脚本的站点授权（' + site + '）。');
      function expired() {
        if (done) return;
        fail(kind + '请求超时。请检查油猴对 ' + site + ' 的访问权限。');
        try {
          handle?.abort?.();
        } catch {}
      }
      // Anonymous requests use fetch in Chrome, which can ignore GM's timeout.
      const timer = setTimeout(expired, wait);
      function receive(r) {
        if (done) return;
        try {
          if (r.status !== 200) {
            if (!r.status) return network();
            return fail(
              r.status === 404
                ? '商品或图片不存在。'
                : kind + '请求返回 HTTP ' + r.status + '，请打开 BOOTH 确认能否公开访问。',
            );
          }
          if (r.finalUrl && new URL(r.finalUrl).origin !== new URL(url).origin)
            return fail('商品需要跳转或登录。');
          if (!pic) {
            const text = r.responseText ?? r.response;
            if (typeof text !== 'string' || !text.trim()) return fail(kind + '返回内容为空。');
            return finish(text);
          }
          const b = r.response;
          if (!b || b.size > 12582912 || !/^image\/(jpe?g|png|gif|webp)$/i.test(b.type))
            return fail('不支持的图片。');
          const reader = new FileReader();
          reader.onload = () => finish(reader.result);
          reader.onerror = () => fail('图片解析失败。');
          reader.readAsDataURL(b);
        } catch {
          fail(kind + '返回格式异常。');
        }
      }
      try {
        handle = request({
          method: 'GET',
          url,
          anonymous: true,
          redirect: 'error',
          timeout: wait,
          ...(pic ? { responseType: 'blob' } : {}),
          onload: receive,
          onerror: network,
          ontimeout: expired,
          onabort: network,
        });
        handle?.catch?.(network);
      } catch {
        network();
      }
    });
  }
  function valid(u, n) {
    try {
      let a = new URL(u);
      return (
        a.origin === 'https://booth.pximg.net' &&
        !a.username &&
        !a.password &&
        a.pathname.includes('/i/' + n + '/') &&
        /\.(?:jpe?g|png|webp|gif)$/i.test(a.pathname)
      );
    } catch {
      return false;
    }
  }
  async function item(n, progress) {
    const link = 'https://booth.pm/ja/items/' + n;
    progress('商品资料');
    const json = await load(link + '.json', '商品资料');
    let d;
    try {
      d = JSON.parse(json);
    } catch {
      throw Error('BOOTH 没有返回商品 JSON，请打开商品页确认能否公开访问。');
    }
    if (!d || String(d.id) !== n || !d.name || d.is_adult || d.is_placeholder)
      throw Error('仅支持一般公开商品。');
    let pics = (d.images || []).filter((p) => valid(p.original, n)).slice(0, 40);
    images.set(
      n,
      pics.map((p) => p.original),
    );
    let sections = [],
      warning = '';
    progress('商品正文');
    try {
      const raw = await load(link, '商品正文');
      const template = document.createElement('template');
      template.innerHTML = raw;
      for (let el of template.content.querySelectorAll('section.shop__text')) {
        let h = el.querySelector('h2');
        const label = h?.textContent.trim() || '';
        h?.remove();
        for (let b of el.querySelectorAll('br')) b.replaceWith('\n');
        let body = el.textContent.trim();
        if (body) sections.push({ label, body: body.slice(0, 16000) });
      }
    } catch {
      warning = '未能获取商品正文，已保留基本资料。';
    }
    return {
      warning,
      id: n,
      title: d.name,
      shop: d.shop?.name || '',
      shopId: String(d.shop?.url || '').match(/^https:\/\/([a-z0-9-]+)\.booth\.pm\//)?.[1] || '',
      summary: String(d.description || '').trim(),
      price: d.price || '',
      parts: sections,
      images: pics.map((p) => ({ thumb: valid(p.resized, n) ? p.resized : p.original })),
    };
  }
  // Only public shop listing pages. Never fetch arbitrary URLs from the page.
  async function shopPage(slug, page) {
    const base = 'https://' + slug + '.booth.pm/';
    const source = await load(base + (page === 1 ? '' : 'items?page=' + page), '店铺目录');
    const template = document.createElement('template');
    template.innerHTML = source;
    const root = template.content,
      list = [],
      seen = new Set();
    let excluded = 0;
    const cards = root.querySelectorAll('[data-item]');
    if (!cards.length) throw Error('未找到公开的商品列表，请检查店铺网址或访问权限。');
    for (const card of cards) {
      let p;
      try {
        p = JSON.parse(card.getAttribute('data-item'));
      } catch {
        continue;
      }
      const id = String(p?.id);
      if (
        !/^[1-9]\d{0,9}$/.test(id) ||
        !p.name ||
        seen.has(id) ||
        p.shop?.url?.replace(/\/?$/, '/') !== base
      )
        continue;
      seen.add(id);
      if (p.is_adult || p.is_placeholder || /R[- ]?18\b/i.test(p.name)) {
        excluded++;
        continue;
      }
      list.push({
        id,
        title: String(p.name).slice(0, 350),
        shop: String(p.shop.name || slug).slice(0, 160),
        price: String(p.price || '').slice(0, 80),
        category: String(p.category?.name?.ja || p.category?.name?.en || '').slice(0, 80),
        shopId: slug,
      });
    }
    if (!seen.size) throw Error('无法识别这页的商品，未导入。');
    const next = root.querySelector('a[rel~="next"]')?.getAttribute('href');
    let more = false;
    if (next) {
      const u = new URL(next, base);
      if (u.origin !== new URL(base).origin || Number(u.searchParams.get('page')) !== page + 1)
        throw Error('店铺分页格式已变化，请检查下一页。');
      more = true;
    }
    return { list, more, excluded };
  }
  async function handle(data, send) {
    if (!data || typeof data !== 'object') return;
    const { path, key } = data;
    const m =
      typeof path === 'string' && path.match(/^\/item\/([1-9]\d{0,9})(?:\/image\/(\d{1,2}))?$/);
    const shop =
      typeof path === 'string' &&
      path.match(/^\/shop\/([a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)\/([1-9]\d{0,3})$/);
    if ((!m && !shop) || typeof key !== 'string' || !key || key.length > 80) return;
    const respond = (value, error) => send({ key, value, error });
    const progress = (stage) => send({ key, stage });
    if (shopAccess !== !!shop) return respond(null, '请点击对应的读取按钮。');
    if (active) return respond(null, '上一次读取还在进行，请稍后再试。');
    if (Date.now() > until || quota <= 0) return respond(null, '请在表单内再次点击获取。');
    active = true;
    quota--;
    try {
      if (shop) {
        progress('店铺目录');
        respond(await shopPage(shop[1], +shop[2]));
      } else if (m[2] === undefined) respond(await item(m[1], progress));
      else {
        const url = images.get(m[1])?.[+m[2]];
        if (!url) throw Error('请重新获取商品。');
        progress('封面');
        respond(await load(url, '封面'));
      }
    } catch (err) {
      respond(null, err.message || '读取失败');
    } finally {
      active = false;
    }
  }

  // Restrict communication to this document. Strings work across isolated script worlds.
  document.addEventListener('interlude:request', (e) => {
    if (e.target !== document || typeof e.detail !== 'string' || e.detail.length > 240) return;
    let data;
    try {
      data = JSON.parse(e.detail);
    } catch {
      return;
    }
    handle(data, (reply) =>
      document.dispatchEvent(
        new CustomEvent('interlude:response', { detail: JSON.stringify(reply) }),
      ),
    );
  });
  // Support older copies of the page without sending progress as a final result.
  window.addEventListener('message', (e) => {
    if (
      e.origin !== origin ||
      (e.source !== window && e.source !== document.defaultView) ||
      e.data?.kind !== 'interlude-request'
    )
      return;
    handle(e.data, (reply) => {
      if (!reply.stage) window.postMessage({ kind: 'interlude-response', ...reply }, origin);
    });
  });
  root.dataset.boothShop = '1';
  root.dataset.boothReaderVersion = '1.2.0';
  root.dataset.boothReaderProtocol = '2';
  root.dataset.boothReader = '1';
})();
