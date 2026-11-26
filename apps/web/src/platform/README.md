# platform

The only place that touches browser APIs (camera, storage, wake lock, theme, …).
Everything else imports from here, so each module can be swapped for a Capacitor plugin later.
