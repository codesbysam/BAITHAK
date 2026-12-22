# How Baithak works

Baithak lets a host invite up to five other people to a video call. The host creates a room in a browser. A guest opens a link, checks their microphone and camera, and joins without creating an account.

Imagine a study group with a host and two friends. When the host clicks **New meeting**, three different kinds of communication will eventually be involved.

| What happens | How it travels | Where to look |
| --- | --- | --- |
| The host signs in and creates a room. | The browser makes HTTP requests to the Express API. Each request gets a response. | [Dashboard](../client/src/pages/Dashboard.jsx) and [meeting controller](../server/src/controllers/meetingController.js) |
| A friend arrives, sends a message or raises a hand. | Socket.IO keeps a live connection to the Node server so it can notify everyone immediately. | [Room events](../server/src/sockets/roomHandlers.js) and [client listeners](../client/src/hooks/usePeerConnections.js) |
| Everyone sees and hears each other. | WebRTC carries audio and video between browsers, using a relay when needed and available. | [WebRTC helpers](../client/src/lib/webrtc.js) and [video grid](../client/src/components/VideoGrid.jsx) |

## 1. Starting the app

Vite builds the React frontend. [App.jsx](../client/src/App.jsx) matches each URL to a page. Tailwind and the styles in [design.css](../client/src/design.css) and [workspace.css](../client/src/workspace.css) control the layout, including the phone view.

Zustand stores information that several components need. The [account store](../client/src/store/authStore.js) remembers who is signed in. The [room store](../client/src/store/roomStore.js) holds the current camera stream, people, messages and host controls. Changing a store value lets React update the relevant parts of the screen.

## 2. Signing in and creating a meeting

The [authentication controller](../server/src/controllers/authController.js) uses bcrypt to hash an account password. The server issues a 15-minute access token. The browser also receives an HTTP-only refresh cookie with a seven-day lifetime. When a refresh succeeds, the server replaces that cookie and returns a fresh access token. The dashboard uses the account identity to load the host's meetings.

The host picks a title, optional passcode and optional waiting room. The server saves the meeting with its host ID and a room code. **Copy link** puts the room URL on the clipboard. The passcode stays out of the URL.

## 3. Joining and waiting

[PreJoin.jsx](../client/src/pages/PreJoin.jsx) checks the room link before requesting devices. [useMediaStream](../client/src/hooks/useMediaStream.js) asks for the microphone and camera. If a device is missing, it tries to keep the other one available. The preview is local.

On **Join Meeting**, the API checks the passcode when required and issues a two-hour join token for the meeting. The browser uses that token to open its Socket.IO connection. The server checks the room lock, capacity and waiting-room setting. The meeting creator can enter as host. A waiting guest sees a waiting screen until the host admits or declines them.

After admission, the server sends the current roster in `room:joined`. The app then opens the call controls and loads chat history. A connection ID identifies a live participant, even when two people have the same display name.

## 4. Connecting three browsers

The newest arrival starts a connection to each person already in the room.

1. The newcomer sends an **offer** describing the media the browser can exchange.
2. The other browser replies with an **answer**. Socket.IO delivers these setup messages.
3. Both browsers exchange possible network routes called **ICE candidates**. STUN helps discover an external address. TURN can relay media if a direct route fails.
4. The browser attaches incoming audio and video tracks to the other person's tile.

This arrangement is called a **mesh**. Three people have three pairs of connections. Six people have fifteen pairs, with five connections per person. Each additional person adds upload and processing work for everyone else. That is why this version targets small rooms. For much larger meetings, a media server called an SFU could forward selected streams.

## 5. During the call

- **Mute and camera** change which local tracks are enabled. A socket event updates the indicators on other screens.
- **Screen sharing** switches the outgoing video track to the selected display while keeping the microphone. A late arrival receives the shared display. Stopping the share releases the capture and restores the camera track with its current enabled state.
- **Chat** sends text to the [chat handler](../server/src/sockets/chatHandlers.js), which checks membership, handles message limits, saves the text and broadcasts it. **Raise Hand** sends a separate event to update the tile.
- **Host controls** use [host handlers](../server/src/sockets/hostHandlers.js) to manage admission, mute participants, remove someone or lock the room.

## 6. What happens when someone leaves

Imagine one friend closes their tab. The server removes that connection and tells the other browsers. They close its peer connection, discard pending network candidates and remove the tile. A delayed microphone or video update can only change a person who is still on the roster. This prevents an empty “Participant” tile from reappearing. When the host leaves, the server can transfer the role to someone still in the room.

The browser keeps the same local devices between preview and the live room. Leaving that part of the app releases the camera, microphone and display capture. A returning browser gets a fresh roster.

## 7. Where the data lives

| Data | Location |
| --- | --- |
| Accounts, meeting records, chat messages and refresh-token hashes | [MongoDB through Mongoose](../server/src/models/storeAdapter.js) when configured. With no database URI the server uses local files. |
| Live membership, host, lock and waiting list | [Redis or a process-local memory fallback](../server/src/config/redis.js). The fallback loses state when the process restarts. |
| Camera, microphone and display streams | Browser media tracks. The app does not save a recording of the call. |

Check [health](https://baithak-api-1vzs.onrender.com/api/v1/health) and read the `database` field. `local` means local files are in use. `connected` means MongoDB is connected. `unavailable` means a configured database cannot currently be reached. [Readiness](https://baithak-api-1vzs.onrender.com/api/v1/ready) returns HTTP 200 only with MongoDB connected.

## 8. Deployment and testing

The frontend is static HTML, CSS, JavaScript and fonts. It can run on Render Static Sites or Vercel. The Node backend needs a running process for Socket.IO. [render.yaml](../render.yaml) describes the Render setup. For Vercel, use `client` as the project root. [vercel.json](../client/vercel.json) forwards API requests to Render and serves the app for direct room links. Socket.IO connects directly to the Render backend.

Keep the database connection string in the backend environment as `MONGO_URI`. Before switching storage, preserve any existing records that matter. Switching to MongoDB does not automatically import local files.

From the repository root, run `npm --prefix client test`, `npm --prefix server test -- --runInBand`, `npm --prefix client run lint` and `npm --prefix client run build`. The [Playwright tests](../e2e/meeting.spec.js) exercise separate browsers with generated audio and video. For a final demo check, try a phone on mobile data and a laptop on Wi-Fi. Confirm that both hear each other, that a new arrival sees a shared screen, and that leaving removes the tile.
