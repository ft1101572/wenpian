# VideoAsk · 问片

[简体中文](README.md) · [繁體中文](README.zh-TW.md) · [English](README.en.md) · [日本語](README.ja.md) · **Español**

Envía enlaces de YouTube a Gemini en una ventana compacta y consulta el estado del envío desde YouTube. La extensión usa el idioma del navegador si está disponible. En los demás casos, usa el inglés.

## Instalar desde el código fuente

1. En GitHub, selecciona **Code → Download ZIP** y descomprime el archivo.
2. Abre `edge://extensions` en Edge o `chrome://extensions` en Chrome. Activa el modo de desarrollador, selecciona la opción para cargar una extensión descomprimida y elige la carpeta `extension`.
3. Recarga las pestañas de YouTube que tengas abiertas. La primera vez, acepta en los ajustes el envío de los enlaces de YouTube seleccionados y guarda los cambios.

## Usar VideoAsk

- Haz clic derecho en una zona vacía de la página de un vídeo para enviarlo a Gemini con o sin la posición actual de reproducción. Haz clic derecho en una miniatura o enlace para enviar ese destino. El navegador puede agrupar las opciones en el submenú **VideoAsk**.
- Pulsa **Alt+Q** para enviar la página de YouTube actual o **Alt+W** para incluir la marca de tiempo. También puedes usar el icono de la barra de herramientas o el botón flotante. Ambos atajos se pueden cambiar o borrar en los ajustes de extensiones del navegador.
- De forma predeterminada se envía solo el enlace. Puedes activar un borrador de seguimiento en los ajustes avanzados. Después de enviar el enlace, VideoAsk rellena el borrador. Cuando Gemini termine de responder, pulsa Intro si quieres enviarlo.
- La ventana mide aproximadamente 520 × 640 y se abre sin tomar el foco, en una pantalla libre o cerca de la esquina inferior derecha. YouTube muestra el estado del envío. Si se requiere una acción manual, revisa la ventana de Gemini.

## Desarrollo

Ejecuta las pruebas con `node --test tests/link-shuttle.test.mjs`. Para publicar en una tienda, crea un ZIP con el contenido de `extension` e incluye `LICENSE` en la raíz. Consulta la [política de privacidad](PRIVACY.md).

VideoAsk es una extensión independiente basada en [Open with Gemini](https://github.com/michaljonik/open-with-gemini) y publicada bajo la [licencia MIT](LICENSE).
