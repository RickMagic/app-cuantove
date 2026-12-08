<div align="center">

<img src="docs/screenshots/hero.png" alt="CuantoVE — Conversor minimalista BCV, USDT, Paralelo y Euro" width="100%" />

<br />

# CuantoVE

**El conversor venezolano con diseño iOS — rápido, minimalista, offline y sin anuncios.**  
Bolívares · Dólar BCV · USDT (Binance P2P) · Dólar Paralelo · Euro BCV

<br />

[**⬇ Descargar APK para Android (Última versión)**](https://github.com/RickMagic/app-cuantove/releases/latest)

[Pantallas](#pantallas) · [Características](#por-qué-cuantove) · [Instalación](#cómo-instalar-en-android) · [Privacidad](PRIVACY.md) · [Licencia MIT](LICENSE)

</div>

---

## Pantallas

<table align="center">
  <tr>
    <td align="center" width="25%">
      <img src="docs/screenshots/screen-oled.png" alt="CuantoVE Modo Oscuro OLED" width="210" /><br />
      <strong>Modo OLED</strong><br />
      <sub>BCV vs. USDT y cálculo de ahorro</sub>
    </td>
    <td align="center" width="25%">
      <img src="docs/screenshots/screen-light.png" alt="CuantoVE Modo Claro y Gráfica de Tendencia" width="210" /><br />
      <strong>Claro y Tendencia</strong><br />
      <sub>Gráfica interactiva 7D / 30D</sub>
    </td>
    <td align="center" width="25%">
      <img src="docs/screenshots/screen-keypad.png" alt="CuantoVE Teclado Numérico Propio" width="210" /><br />
      <strong>Teclado Propio</strong><br />
      <sub>Control total con una sola mano</sub>
    </td>
    <td align="center" width="25%">
      <img src="docs/screenshots/screen-details.png" alt="CuantoVE Detalle de Tasas y Tasa Manual" width="210" /><br />
      <strong>Detalle de Tasas</strong><br />
      <sub>Brechas, Compra/Venta y tasa manual</sub>
    </td>
  </tr>
</table>

---

## ¿Por qué CuantoVE?

| | |
| :--- | :--- |
| **¿Qué me conviene más?** | Compara cara a cara **BCV Oficial** contra **USDT Binance P2P** y calcula al instante cuántos USDT gastas y cuánto ahorras. |
| **Diseño iOS HIG (Claro y OLED)** | Tarjetas Bento con vidrio esmerilado, modo oscuro negro puro (`#000000`), modo claro (`#F2F2F7`) y pantalla completa real *edge-to-edge*. |
| **Tendencia 7D / 30D** | Gráfica interactiva deslizable por día para **BCV**, **USDT** y **Paralelo**, con variación porcentual, mínimo y máximo. |
| **Widgets de vidrio en pantalla de inicio** | 4 widgets nativos de Android en acabado cristal translúcido: Mini Píldora (`2×1`), Tarjeta configurable (`2×2`), Barra 3 Tasas (`4×1`) y Comparador BCV vs USDT (`4×2`). |
| **Carrito de mercado multi-moneda** | Suma productos mezclando `$`, `Bs` y `€` con `+16% IVA` opcional, barra de presupuesto en vivo y resumen listo para WhatsApp. |
| **Teclado Fintech Moderno** | Orden rápido `1 · 2 · 3` arriba, flecha sutil para bajar el teclado y botón ancho dinámico **`Copiar`** con el monto convertido. |
| **Notificaciones locales 24/7** | Avisa en cuanto cambie el **Dólar o Euro BCV** o salga una nueva versión — con control en Ajustes para activar, desactivar o silenciar sin backend ni Firebase. |
| **Instantánea y Offline** | Guarda las últimas tasas e históricos en tu teléfono para abrir al instante incluso sin conexión a internet. |
| **Cero anuncios, cero rastreo** | 100% código abierto, sin cuentas, sin publicidad y solo con permisos `INTERNET` y `POST_NOTIFICATIONS` (opcional). |

---

## Cómo instalar en Android

1. Entra a [**GitHub Releases**](https://github.com/RickMagic/app-cuantove/releases/latest) y descarga el archivo **`CuantoVE-v1.2.0-release.apk`**.
2. Ábrelo desde tus descargas en tu teléfono Android.
3. Si es la primera vez que instalas una app fuera de Google Play, habilita *"Instalar apps desconocidas"* para tu navegador o gestor de archivos.
4. La propia app te avisará discretamente cuando exista una nueva versión disponible.

---

<details>
<summary><strong>Desarrollo local y compilación (para desarrolladores)</strong></summary>

<br />

**Stack:** React 19 · TypeScript · Vite · Tailwind CSS v4 · Motion · Capacitor 8 (Android).  
Arquitectura 100% cliente sin backend propio.

```bash
# Instalar dependencias y ejecutar en desarrollo
npm install
npm run dev

# Compilar versión web de producción
npm run build

# Compilar APK Android (requiere JDK 21 + Android SDK)
npm run apk:debug
npm run apk:release   # Requiere android/keystore.properties
```

Para firmar lanzamientos automáticos desde [`.github/workflows/release-apk.yml`](.github/workflows/release-apk.yml), añade en **Settings → Secrets and variables → Actions** los secretos `ANDROID_KEYSTORE_BASE64`, `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS` y `ANDROID_KEY_PASSWORD`.

</details>

---

## Privacidad y Aviso Legal

- **Privacidad:** CuantoVE **no recopila datos personales**, no usa rastreadores ni anuncios y solo utiliza conexiones HTTPS cifradas. Consulta [PRIVACY.md](PRIVACY.md).
- **Aviso legal:** Aplicación independiente de código abierto con fines informativos. **No está afiliada, patrocinada ni avalada por el Banco Central de Venezuela (BCV), Binance, DolarApi, CriptoYa ni Yadio.** Verifica siempre el monto final antes de realizar cualquier transacción.
- **Fuentes:** [DolarApi.com](https://github.com/enzonotario/dolarapi.com) (MIT) · [CriptoYa](https://criptoya.com) · [Yadio](https://yadio.io) · [Inter](https://rsms.me/inter/) · [Lucide](https://lucide.dev) · [Capacitor](https://capacitorjs.com).
- **Licencia:** Distribuido bajo la [Licencia MIT](LICENSE).
