// ==UserScript==
// @name         幕间手记 · BOOTH 读取
// @namespace    https://1842a-droid.github.io/coccoc/
// @version      1.0.0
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
  const request = typeof GM_xmlhttpRequest === 'function' ? GM_xmlhttpRequest : GM.xmlHttpRequest;
  const images = new Map();
  let until = 0,
    quota = 0,
    active = false;
  function allow(e) {
    if (!e.isTrusted || !e.target?.closest) return;
    let b = e.target.closest('#getItem,#runBatch,[data-photo],#fbooth');
    if (!b || !b.closest('dialog[open]') || (e.type === 'keydown' && e.key !== 'Enter')) return;
    until = Date.now() + (b.id === 'runBatch' ? 600000 : 65000);
    quota = b.id === 'runBatch' ? 40 : 2;
  }
  document.addEventListener('paste', allow, true);
  document.addEventListener('click', allow, true);
  document.addEventListener('keydown', allow, true);
  function load(url, pic = false) {
    return new Promise((ok, no) => {
      request({
        method: 'GET',
        url,
        anonymous: true,
        timeout: 18000,
        redirect: 'error',
        responseType: pic ? 'blob' : 'text',
        onload: (r) => {
          if (r.status !== 200)
            return no(
              Error(
                r.status === 404 ? '商品不存在或已下架。' : 'BOOTH 暂时无法访问，请打开原页面确认。',
              ),
            );
          if (r.finalUrl && new URL(r.finalUrl).origin !== new URL(url).origin)
            return no(Error('商品需要跳转或登录。'));
          if (!pic) return ok(r.responseText);
          let b = r.response;
          if (!b || b.size > 12582912 || !/^image\/(jpe?g|png|gif|webp)$/.test(b.type))
            return no(Error('不支持的图片'));
          let reader = new FileReader();
          reader.onload = () => ok(reader.result);
          reader.onerror = () => no(Error('图片解析失败'));
          reader.readAsDataURL(b);
        },
        onerror: () => no(Error('请检查网络和脚本的站点授权。')),
        ontimeout: () => no(Error('BOOTH 读取超时。')),
      });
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
  async function item(n) {
    const link = 'https://booth.pm/ja/items/' + n;
    const d = JSON.parse(await load(link + '.json'));
    if (String(d.id) !== n || !d.name || d.is_adult || d.is_placeholder)
      throw Error('仅支持一般公开商品。');
    let pics = (d.images || []).filter((p) => valid(p.original, n)).slice(0, 40);
    images.set(
      n,
      pics.map((p) => p.original),
    );
    let sections = [];
    try {
      const raw = await load(link);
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
    } catch {}
    return {
      id: n,
      title: d.name,
      shop: d.shop?.name || '',
      summary: String(d.description || '').trim(),
      price: d.price || '',
      parts: sections,
      images: pics.map((p) => ({ thumb: valid(p.resized, n) ? p.resized : p.original })),
    };
  }
  window.addEventListener('message', async (e) => {
    if (e.origin !== origin || e.source !== window || e.data?.kind !== 'interlude-request') return;
    let { path, key } = e.data,
      m = typeof path === 'string' && path.match(/^\/item\/([1-9]\d{0,9})(?:\/image\/(\d{1,2}))?$/);
    if (!m || typeof key !== 'string' || key.length > 80) return;
    const respond = (value, error) =>
      window.postMessage({ kind: 'interlude-response', key, value, error }, origin);
    if (active || Date.now() > until || quota <= 0) return respond(null, '请在表单内再次点击获取。');
    active = true;
    quota--;
    try {
      if (!m[2]) respond(await item(m[1]));
      else {
        let url = images.get(m[1])?.[+m[2]];
        if (!url) throw Error('请重新获取商品。');
        respond(await load(url, true));
      }
    } catch (err) {
      respond(null, err.message || '读取失败');
    } finally {
      active = false;
    }
  });
  document.documentElement.dataset.boothReader = '1';
})();
