# Neosys Website

A React site built with Vite. The commands below turn it into plain HTML, CSS,
and JS that any normal web server can serve. There is no database and no backend.

## 1. Install (first time only)

Install Node.js first (https://nodejs.org). Then, in this folder, run:

```
npm install
```

## 2. Run it on your computer (to preview while editing)

```
npm run dev
```

Open the address it prints (usually http://localhost:5173). It reloads
automatically as you edit files in `src/`.

### If the code runs on a remote server or container (SSH)

When you edit on a machine you SSH into, `npm run dev` runs there and binds to
that machine's own `localhost`, which your laptop cannot open. Forward the port
through your SSH connection instead. From your laptop, connect like this:

```
ssh -L 5173:localhost:5173 user@your-server
```

Keep that session open. On the server, run `npm run dev` as normal. Then on
your laptop open http://localhost:5173. The tunnel carries it, and live reload
still works. Closing the SSH session closes the tunnel. Nothing is exposed to
the public.

## 3. Build the real website

```
npm run build
```

This creates a `dist/` folder. That folder IS the website: an `index.html`
plus an `assets/` folder with the CSS and JS. Those files are all you deploy.

## 4. Put it on your server (replacing the current neosys.com)

Your server runs Apache on Ubuntu. Apache serves one folder for neosys.com,
called the "document root". It is often `/var/www/html`, or a path set in the
site's config file under `/etc/apache2/sites-available/`. To find it, run this
on the server:

```
grep -ri documentroot /etc/apache2/sites-enabled/
```

To swap the old site for this one:

1. Build it (step 3). You now have a `dist/` folder on your computer.

2. Copy the CONTENTS of `dist/` (not the folder itself) up to the server:

   ```
   scp -r dist/* user@neosys.com:/tmp/neosys-new/
   ```

3. On the server, back up the old site and move the new files in. Replace
   `/var/www/html` with your real document root if it is different:

   ```
   sudo mv /var/www/html /var/www/html.backup
   sudo mkdir /var/www/html
   sudo cp -r /tmp/neosys-new/* /var/www/html/
   ```

4. The site ships an `.htaccess` for security headers and caching. For it to
   take effect, the site's Apache config must have `AllowOverride All` on that
   directory. If you change the config, reload Apache:

   ```
   sudo systemctl reload apache2
   ```

5. Visit neosys.com. The new site is live. If something looks wrong, you still
   have the old site in `/var/www/html.backup`.

## Important: this site expects to live at the domain root

The build loads its files from `/assets/...`, so it must be served at the top
of the domain, like `https://neosys.com/`. As built, it will NOT work from a
sub-path like `https://neosys.com/x/y/`.

If you really need it under a sub-folder, set that path in `vite.config.js`
BEFORE building:

```js
export default defineConfig({
  base: '/x/y/',   // the sub-path the site will live under
  // ...rest stays the same
})
```

Then run `npm run build` again and copy `dist/` into that sub-folder. For a
normal "this is neosys.com" setup, leave `base` alone.

## The contact form

The Request Demo form sends email through EmailJS using the keys in
`src/config/emailjs.js`. Replace those with your own EmailJS account values so
enquiries reach your inbox instead of the original developer's.
