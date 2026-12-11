<div align="center">

<img src="https://capsule-render.vercel.app/api?type=waving&color=0:120a05,50:4a2a12,100:c0853a&height=220&section=header&text=Gameroom%20Library&fontSize=60&fontColor=fff4e0&fontAlignY=36&desc=A%20cozy%203D%20reading%20room%20you%20can%20walk%20through%20in%20your%20browser&descAlignY=58&descSize=18&animation=fadeIn" width="100%" alt="Gameroom Library" />

<a href="https://gameroom-library.vercel.app"><img src="https://img.shields.io/badge/📚_Enter_the_room-c0853a?style=for-the-badge" alt="Enter the room" /></a>
<img src="https://img.shields.io/badge/React-20232a?style=for-the-badge&logo=react" alt="React" />
<img src="https://img.shields.io/badge/TypeScript-20232a?style=for-the-badge&logo=typescript" alt="TypeScript" />
<img src="https://img.shields.io/badge/Three.js-20232a?style=for-the-badge&logo=threedotjs" alt="Three.js" />
<img src="https://img.shields.io/badge/Vite-20232a?style=for-the-badge&logo=vite" alt="Vite" />
<img src="https://img.shields.io/badge/Supabase-20232a?style=for-the-badge&logo=supabase" alt="Supabase" />

<br/><br/>

<a href="https://gameroom-library.vercel.app"><img src="https://loli-mariscal.vercel.app/assets/GameroomLibrary/room-1.webp" width="100%" alt="The reading room by the fireplace" /></a>

<table>
<tr>
<td width="50%"><img src="https://loli-mariscal.vercel.app/assets/GameroomLibrary/room-2.webp" alt="Fireplace, sofa and wall screen" /></td>
<td width="50%"><img src="https://loli-mariscal.vercel.app/assets/GameroomLibrary/room-3.webp" alt="Bookshelves and the garden window" /></td>
</tr>
</table>

</div>

An interactive 3D reading room you can explore from your browser: bookshelves filled with your physical and digital books, a cozy corner with a sofa and a fireplace, a garden behind the window that follows the **real sun position and weather of your city**, and a screen on the wall to manage your whole collection.

**👉 Step inside at [gameroom-library.vercel.app](https://gameroom-library.vercel.app)**: create an account and get your own room.

---

## 🌟 Features

<table>
<tr>
<td width="50%" valign="top">

### 🛋️ A room to explore
Walk around in first person, browse the shelves, sit by the fire and interact with the fireplace, the lamp, the candles, the window, the gramophone… or pet the cat 🐈‍⬛.

### 🌦️ A living atmosphere
Sunlight and outdoor weather (rain, snow, storms, fog) sync live with the real coordinates of the city you choose.

### 🔐 Private accounts
Secure sign-up and login with Supabase Auth. Every user gets their own private library, enforced with **Row Level Security** policies in Postgres.

### 📖 Built-in e-book reader
Attach your own **EPUB** or **PDF** files to any book. They stay in your browser (**IndexedDB**, up to 300 MB per file) and are never uploaded. Natural page turns, color highlights with notes, and bookmarks.

</td>
<td width="50%" valign="top">

### 🗂️ Full collection management
A screen on the wall to search, filter by status (read, reading, unread), format (novel or manga) or tags, mark favorites, bulk-edit, and find any book in the room with a spotlight that lights it up.

### ➕ Add and edit books
Search by ISBN or title in Open Library (and Google Books with an API key), or add books by hand with your own cover image.

### 📅 Reading journal & challenges
Set a yearly reading goal, check a color-coded reading calendar, add ratings, reviews and re-reads, and generate a **"✨ My year in books"** summary.

### 📌 Cork board, focus mode & photos
Pin sticky notes, stickers and favorite quotes to a 3D cork board. Start a reading timer (10 to 60 min) while the cat sleeps by the fire, and take a postcard-style photo of your room.

</td>
</tr>
</table>

---

## 🛠️ Tech highlights

| Area | How it's done |
|---|---|
| **3D scene** | React Three Fiber + Drei, first-person camera with collisions, post-processing and PBR textures |
| **Dynamic environment** | Solar cycle and live weather from the Open-Meteo API, driving lights, sky, rain and snow |
| **Backend** | Supabase (Postgres, Auth, Storage) with SQL migrations and RLS policies |
| **Offline files** | EPUB/PDF storage in IndexedDB, rendered with epub.js and PDF.js |
| **Type safety** | TypeScript across the app, with shared types in `types.ts` |
| **Checks** | Automated scripts for shelf layout, daylight, diary, RLS rules and backups (`npm run check`) |

---

## 🚀 Run it locally

```bash
npm install
npm run dev
```

You'll need your own Supabase project: run the SQL files in [`supabase/migrations`](supabase/migrations) and create a `.env` file with `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY`.

---

## 📁 Project structure

```text
src/
├── assets/             # PBR textures, ambient sounds and 3D models (.glb)
├── components/         # HTML interface:
│   ├── reader/         # EPUB and PDF reader (highlights, notes and bookmarks)
│   ├── AuthScreen.tsx  # Sign-up, login and password recovery
│   ├── BookDashboard.tsx # Library screen on the wall (search, filters, etc.)
│   ├── BookDetailPanel.tsx # Book details, attach/remove EPUB or PDF, progress
│   ├── BookViewer.tsx  # Close-up 3D viewer to turn the book and read the synopsis
│   ├── BoardEditor.tsx # Cork board editor (sticky notes, stickers and quotes)
│   ├── DiaryPanel.tsx  # Reading journal, yearly challenge and annual summary
│   ├── FocusTimer.tsx  # Focus mode timer
│   └── PhotoButton.tsx # Postcard-style photo of the room
├── data/               # Book settings, styles and model manifest
├── hooks/              # React hooks (ambience, solar cycle, weather and textures)
├── scene/              # 3D scene (React Three Fiber):
│   ├── core/           # First-person camera, lighting, collisions and post-processing
│   ├── room/           # Floor, walls, window, door, ceiling and rug
│   ├── shelves/        # Bookshelves and smart book layout
│   ├── books/          # 3D spines, books and wall screen
│   ├── decor/          # Sofa, fireplace, animated cat, gramophone, cork board and props
│   └── garden/         # Outdoor garden: dynamic sky, rain, snow and lanterns
├── styles/             # Modular CSS stylesheets
├── types.ts            # Shared TypeScript types
└── utils/              # API clients and helpers:
    ├── supabase.ts     # Supabase client and helpers
    ├── ebookStore.ts   # In-browser EPUB/PDF storage (IndexedDB)
    ├── libraryApi.ts   # Library state sync with Supabase
    ├── readerApi.ts    # Reading progress, highlights and bookmarks in Supabase
    ├── diaryApi.ts     # Reading journal in Supabase
    ├── catalogApi.ts   # Search, add, edit and delete books
    └── weatherApi.ts   # Live city weather (Open-Meteo)
supabase/
└── migrations/         # SQL migrations (tables, RLS and Storage)
server/                 # Local API for npm run dev (book search and import)
scripts/                # Automated checks and Supabase import
docs/                   # Detailed project documentation
```

---

## 📜 Docs & credits

- **Full feature guide** (in Spanish): [docs/FUNCIONALIDADES.md](docs/FUNCIONALIDADES.md)
- **Credits & licenses** for the 3D models and textures: [docs/CREDITS.md](docs/CREDITS.md)

Book covers and titles belong to their respective authors and publishers; they are shown for illustrative purposes as part of a personal library.

---

<div align="center">

Made with ☕ and 📚 by **Loli Mariscal**
<br/>
[Portfolio](https://loli-mariscal.vercel.app/) · [LinkedIn](https://www.linkedin.com/in/loli-mariscal-gonzalez-466416330) · [GitHub](https://github.com/LoliMG)

<img src="https://capsule-render.vercel.app/api?type=waving&color=0:c0853a,50:4a2a12,100:120a05&height=100&section=footer" width="100%" alt="" />

</div>
