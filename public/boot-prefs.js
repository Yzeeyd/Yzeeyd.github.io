/* Runs before React: apply saved theme, language and motion preferences so the
   first paint already matches them. Kept tiny and dependency-free. */
(function () {
  try {
    var d = document.documentElement;
    var theme = localStorage.getItem('yaios.theme') || 'system';
    var dark = theme === 'dark' || (theme === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches);
    d.classList.toggle('dark', dark);
    var params = new URLSearchParams(location.search);
    var lang = params.get('lang') || localStorage.getItem('yaios.locale');
    if (lang === 'ar' || lang === 'en') {
      d.lang = lang;
      d.dir = lang === 'ar' ? 'rtl' : 'ltr';
    }
    var motion = localStorage.getItem('yaios.motion');
    if (motion === 'reduce' || motion === 'full') d.dataset.motion = motion;
  } catch (e) {
    /* storage unavailable: defaults apply */
  }
})();
