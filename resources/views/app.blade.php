<!DOCTYPE html>
<html lang="{{ str_replace('_', '-', app()->getLocale()) }}" class="h-full bg-[#f9f9f9] text-slate-900 antialiased">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <meta name="csrf-token" content="{{ csrf_token() }}">

    @include('partials.seo-bootstrap')
    <link rel="icon" type="image/png" href="/assets/branding/favicon.png">
    <link rel="apple-touch-icon" href="/assets/branding/favicon.png">
    <link rel="preload" as="image" href="/assets/branding/supreme-steroids-logo.jpg" fetchpriority="high">

    <link rel="preconnect" href="https://fonts.bunny.net" crossorigin>
    <link rel="dns-prefetch" href="https://fonts.bunny.net">
    <link rel="dns-prefetch" href="//images.unsplash.com">
    <link href="https://fonts.bunny.net/css?family=figtree:400,500,600,700,800&display=swap" rel="stylesheet" />

    @viteReactRefresh
    @vite(['resources/css/app.css', 'resources/js/app.tsx'])
    @inertiaHead
</head>
<body class="h-full font-sans antialiased bg-[#f9f9f9] text-slate-900 selection:bg-blue-200 selection:text-slate-950">
    @inertia
    @unless(request()->is('admin') || request()->is('admin/*') || request()->is('*/admin') || request()->is('*/admin/*'))
    <!-- Smartsupp Live Chat script (excluded on admin routes) -->
    <script type="text/javascript">
      if (!/^(\/[a-z]{2})?\/admin(\/|$)/i.test(window.location.pathname)) {
        var _smartsupp = _smartsupp || {};
        _smartsupp.key = '0bdb3fb9e0920fff6f5fa54237b5821e00ff112f';
        window.smartsupp||(function(d) {
          var s,c,o=smartsupp=function(){ o._.push(arguments)};o._=[];
          s=d.getElementsByTagName('script')[0];c=d.createElement('script');
          c.type='text/javascript';c.charset='utf-8';c.async=true;
          c.src='https://www.smartsuppchat.com/loader.js?';s.parentNode.insertBefore(c,s);
        })(document);
      } else {
        document.documentElement.setAttribute('data-hide-smartsupp', 'true');
      }
    </script>
    <noscript>Powered by <a href="https://www.smartsupp.com" target="_blank">Smartsupp</a></noscript>
    @endunless
</body>
</html>
