# JFIF Converter

JFIF Converter converts image files in the browser session. It supports PNG, JPG, GIF, WebP, ICO, HEIC, BMP, and TIFF. You can set resolution (optional width/height), quality (JPEG / WebP / HEIC), and PNG compression.

The web app lets you select or drop an image and choose the output format. Files are **not stored on the server**: they are converted in memory and returned so you can save them locally.

## Run with Docker

Build and run happen **inside the container** (no Node/Python toolchain required on the host beyond Docker).

```bash
docker compose up --build
```

Open [http://localhost:8000](http://localhost:8000). Interactive API docs: [http://localhost:8000/docs](http://localhost:8000/docs).

Stop:

```bash
docker compose down
```

## Sample JFIF / JPEG URLs for testing

Most JPEGs on the web are encoded as **JFIF** (JPEG File Interchange Format), even when the URL ends in `.jpg`. The links below return stable `image/jpeg` responses you can download and upload in the app (or use as fixtures).

| Description | URL |
| --- | --- |
| Tiny JPEG (107 bytes, from [mathiasbynens/small](https://github.com/mathiasbynens/small)) | https://raw.githubusercontent.com/mathiasbynens/small/master/jpeg.jpg |
| JPEG test image from httpbin | https://httpbin.org/image/jpeg |
| Placeholder JPEG | https://dummyimage.com/600x400/000/fff.jpg |

**`.jfif` extension:** After downloading any of the above, you can rename the file to `something.jfif`; the bytes are unchanged and remain valid JFIF/JPEG.

**In this repository:** a minimal sample is committed at [`samples/sample.jfif`](samples/sample.jfif). After you push to GitHub, you can also load it by URL (replace `OWNER` and branch if needed):

`https://raw.githubusercontent.com/OWNER/JFIF-Converter/main/samples/sample.jfif`
