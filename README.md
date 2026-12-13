# Kessler County Land Bank

A single-player story game that takes place entirely inside a website. You play it in your own web browser, on your own computer, with no internet connection needed to play.

**This is a work of fiction.** The county, the city, the organization and every person in it are invented. Any resemblance to real people or organizations is coincidental.

**Content note:** psychological horror for adults. Themes include old age, loneliness, loss and institutions that fail people. There is no gore.

**Please don't open the game's folders** (`content`, `server` and the others) while you play. They contain the story's secrets. Everything you need is in the website.

---

## What you need

- A Windows 10/11 or macOS computer.
- A current web browser: Chrome, Edge, Firefox or Safari. A window at least 1280 × 720 is best.
- An internet connection the first time you start the game (see below). After that you can play offline.
- Sound or headphones for parts of the game.
- About 1½ to 2 hours. You can stop at any time; your progress is saved.

## Getting the game

1. Open the download link you were given. Your browser downloads a `.zip` file.
2. **Unzip it.** Windows: right-click the file, choose **Extract All…**, then **Extract**. Mac: double-click the file.
3. Open the new folder. That's the game. You can move the folder anywhere you like (for example to your Desktop).

The first time you start it, the game downloads **Node.js** (about 35–50 MB, free, from nodejs.org) into its own `runtime` folder. It needs Node.js to run a small web server on your computer. This happens once and installs nothing elsewhere on your computer. If you already have Node.js 18 or newer, the game uses yours.

## Updates

Each time you start the game, it checks for a newer version and, if there is one, downloads and installs it by itself. Your progress is kept. If you are offline, the game simply starts the version you have.

## Installing Node.js yourself (only if the automatic download fails)

1. Go to <https://nodejs.org> and download the **LTS** version for your computer (`.msi` for Windows, `.pkg` for Mac).
2. Open it and follow the steps, keeping the default options.
3. Start the game again.

## Starting the game

**Windows:** double-click **`Start Game (Windows).bat`**.

- The first time, Windows may show "Windows protected your PC" or "Do you want to run this file?". Click **More info**, then **Run anyway** (or **Run**). This appears because the launcher is not signed by a publisher; it only starts the game on your computer.
- Run it from the unzipped folder, not from inside the `.zip` file.

**macOS:** double-click **`Start Game (Mac).command`**.

- The first time, macOS may say it can't be opened because it is from an unidentified developer. **Right-click** (or Control-click) the file, choose **Open**, then click **Open** again. You only need to do this once.
- If macOS says the file can't be executed, open Terminal, type `chmod +x ` (with a space), drag the file into the Terminal window, press Return, and try again.

A small window opens and says **"The game is running"**, and your browser opens the game. Keep that small window open while you play (you can minimise it).

If you start the game when it is already running, your browser simply opens it again.

**Is it running?** If the small window says "The game is running", it is. If the browser shows "This site can't be reached", the game isn't running: start it again.

## Stopping the game

Close the small "game is running" window, or double-click **`Stop Game (Windows).bat`** / **`Stop Game (Mac).command`**. Your progress is saved automatically.

## Saving and starting over

- Progress is saved automatically, all the time, on your computer. It survives closing the browser, stopping the game and restarting your computer. Start the game again to carry on.
- **To start over from the beginning:** press **Ctrl + Shift + Home** at any time while the game is open, then choose **Start over**. (Or, in the game's website, scroll to the bottom of any page, click **Site preferences**, then **Clear saved data…**.) This can't be undone. Handy if you share the computer with someone who wants to play too.
- The save file is `saves/save.json`. You never need to edit it.

## Tips

- Everything happens inside the website. Read, look around, follow your curiosity.
- Some things take a few minutes to happen, the way they would in real life. If you are waiting, look around the site.
- You never need to search the web: everything you need is in the game.

## Troubleshooting

- **The browser didn't open:** open your browser and go to the address shown in the small window (it looks like `http://127.0.0.1:47318/`).
- **The first start says Node.js could not be downloaded:** check the internet connection and start the game again, or install Node.js yourself (see above).
- **"No free local port":** close other programs and start the game again.
- **Text is too small:** use your browser's zoom (Ctrl + / Cmd +), or Site preferences at the bottom of the game's pages.
- **Antivirus or firewall prompts:** the game only listens on your own computer (address 127.0.0.1). Other devices cannot reach it. It is safe to allow.

## Privacy

The game itself never connects to the internet, collects nothing, and sends nothing anywhere. Everything stays in this folder. The only internet use is by the start-up window: downloading Node.js the first time (from nodejs.org), and checking for and downloading game updates (from the game's download page on GitHub). Nothing about you or your progress is sent.
