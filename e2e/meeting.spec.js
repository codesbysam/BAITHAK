const { test, expect } = require('@playwright/test');

// Feed real browser WebRTC connections without depending on Windows camera drivers.
async function useTestMedia(page, camera = true) {
  await page.addInitScript(hasCamera => {
    const makeStream = async ({ audio, video, display }) => {
      if (video && !hasCamera && !display) throw new DOMException('No camera', 'NotFoundError');
      const stream = new MediaStream();
      if (audio) {
        const context = new AudioContext();
        if (context.state === 'suspended') {
          document.addEventListener('click', () => context.resume(), { once: true });
        }
        const source = context.createOscillator();
        const output = context.createMediaStreamDestination();
        source.connect(output);
        source.start();
        stream.addTrack(output.stream.getAudioTracks()[0]);
      }
      if (video) {
        const canvas = document.createElement('canvas');
        canvas.width = display ? 640 : 320;
        canvas.height = 180;
        const ctx = canvas.getContext('2d');
        const track = canvas.captureStream(10).getVideoTracks()[0];
        const timer = setInterval(() => {
          if (track.readyState === 'ended') return clearInterval(timer);
          ctx.fillStyle = 'navy';
          ctx.fillRect(0, 0, canvas.width, canvas.height);
          ctx.fillStyle = 'white';
          ctx.fillText(String(performance.now()), 20, 90);
        }, 100);
        stream.addTrack(track);
      }
      return stream;
    };
    navigator.mediaDevices.getUserMedia = makeStream;
    navigator.mediaDevices.getDisplayMedia = async () => {
      window.testDisplay = await makeStream({ video: true, display: true });
      return window.testDisplay;
    };
  }, camera);
}

// A placeholder also contains a video element. Verify the media on every tile.
async function expectMedia(pages) {
  await expect.poll(() => Promise.all(pages.map(page =>
    page.locator('video').evaluateAll(videos => videos.map(v => ({
      playing: v.videoWidth > 0,
      audio: v.srcObject?.getAudioTracks().filter(t => !t.muted && t.readyState === 'live').length,
      video: v.srcObject?.getVideoTracks().length,
    })))
  )), { timeout: 15000 }).toEqual(
    pages.map(() => pages.map(() => ({ playing: true, audio: 1, video: 1 })))
  );
}

test.describe('Baithak Multi-User E2E Tests', () => {
  test('3 participants join room, exchange media, chat, host mutes guest, and rejoin cleanly', async ({ browser }) => {
    // Context 1: The Host
    const hostContext = await browser.newContext({
      permissions: ['camera', 'microphone'],
    });
    const hostPage = await hostContext.newPage();
    await useTestMedia(hostPage);

    // Register and login host
    await hostPage.goto('/register');
    const uniqueEmail = `host_${Date.now()}@test.com`;
    await hostPage.fill('input[type="text"]', 'Host Master');
    await hostPage.fill('input[type="email"]', uniqueEmail);
    await hostPage.fill('#new-password', 'orchard blue');
    await expect(hostPage.locator('button[type="submit"]')).toBeDisabled();
    await hostPage.fill('#new-password', 'orchard blue garden light');
    await hostPage.fill('#confirm-password', 'orchard blue garden light');
    await hostPage.click('button[type="submit"]');

    // Wait for Dashboard navigation
    await hostPage.waitForURL('**/dashboard');

    // Create a new meeting
    await hostPage.click('button:has-text("+ New Meeting")');
    await hostPage.fill('input[placeholder="e.g. Weekly Team Sync"]', 'E2E Test Sync');
    await hostPage.fill('#meeting-passcode', '123');
    await expect(hostPage.getByText('Start Meeting', { exact: true })).toBeDisabled();
    await hostPage.fill('#meeting-passcode', '481950');
    await hostPage.click('button:has-text("Start Meeting")');

    // Wait for PreJoin screen
    await hostPage.waitForURL(/\/room\/[a-z]{3}-[a-z]{4}-[a-z]{3}/);
    const roomUrl = hostPage.url();
    const roomId = roomUrl.split('/room/')[1].split('/')[0];

    // Host clicks Join Meeting on PreJoin screen
    await hostPage.getByPlaceholder('Enter passcode').fill('wrong code');
    await hostPage.click('button:has-text("Join Meeting")');
    await expect(hostPage.getByText('Incorrect meeting password')).toBeVisible();
    await hostPage.getByPlaceholder('Enter passcode').fill('481950');
    await hostPage.click('button:has-text("Join Meeting")');
    await hostPage.waitForURL(`**/room/${roomId}/live`);

    // Verify host sees their own local video tile
    await expect(hostPage.locator('video')).toHaveCount(1);

    // Context 2: Guest Alice
    const guest1Context = await browser.newContext({
      permissions: ['camera', 'microphone'],
    });
    const guest1Page = await guest1Context.newPage();
    await useTestMedia(guest1Page);
    await guest1Page.goto(`/room/${roomId}`);
    await guest1Page.fill('input[placeholder="Enter your name"]', 'Guest Alice');
    await guest1Page.getByPlaceholder('Enter passcode').fill('481950');
    await guest1Page.click('button:has-text("Join Meeting")');
    await guest1Page.waitForURL(`**/room/${roomId}/live`);

    // An existing guest and a new arrival should both see the display, even
    // when the presenter has their camera switched off.
    await expectMedia([hostPage, guest1Page]);
    await hostPage.getByTitle('Turn off camera').click();
    await hostPage.getByTitle('Share screen').click();
    await expect(guest1Page.getByText('Screen', { exact: true })).toBeVisible();

    // Context 3: Guest Bob
    const guest2Context = await browser.newContext({
      permissions: ['camera', 'microphone'],
    });
    const guest2Page = await guest2Context.newPage();
    await useTestMedia(guest2Page);
    await guest2Page.goto(`/room/${roomId}`);
    await guest2Page.fill('input[placeholder="Enter your name"]', 'Guest Bob');
    await guest2Page.getByPlaceholder('Enter passcode').fill('481950');
    await guest2Page.click('button:has-text("Join Meeting")');
    await guest2Page.waitForURL(`**/room/${roomId}/live`);

    for (const guestPage of [guest1Page, guest2Page]) {
      await expect(guestPage.getByText('Screen', { exact: true })).toBeVisible();
      const presentation = guestPage.locator('video.object-contain');
      await expect(presentation).toBeVisible();
      await expect.poll(() => presentation.evaluate(v => v.videoWidth), { timeout: 15000 }).toBe(640);
    }
    await hostPage.getByTitle('Stop sharing screen').click();
    await expect.poll(() => hostPage.evaluate(() => window.testDisplay.getVideoTracks()[0].readyState)).toBe('ended');
    await expect(guest1Page.getByText('Screen', { exact: true })).toHaveCount(0);
    await hostPage.getByTitle('Turn on camera').click();
    await guest1Page.getByTitle('Raise Hand').click();
    await expect(hostPage.getByText('Hand raised')).toBeVisible();
    await guest1Page.getByTitle('Lower Hand').click();
    await expect(hostPage.getByText('Hand raised')).toHaveCount(0);

    // 1. Assert all 3 participants see exactly 3 video tiles
    await expect(hostPage.locator('video')).toHaveCount(3, { timeout: 15000 });
    await expect(guest1Page.locator('video')).toHaveCount(3, { timeout: 15000 });
    await expect(guest2Page.locator('video')).toHaveCount(3, { timeout: 15000 });

    await expectMedia([hostPage, guest1Page, guest2Page]);

    // 2. Chat messaging test: Guest Alice sends a message
    await guest1Page.click('button[title="Chat"]');
    await guest1Page.fill('input[placeholder="Send a message..."]', 'Hello team from Alice!');
    await guest1Page.press('input[placeholder="Send a message..."]', 'Enter');

    // Host opens chat to check receipt
    await hostPage.click('button[title="Chat"]');
    await expect(hostPage.locator('text=Hello team from Alice!')).toBeVisible({ timeout: 5000 });

    // Guest Bob opens chat to check receipt
    await guest2Page.click('button[title="Chat"]');
    await expect(guest2Page.locator('text=Hello team from Alice!')).toBeVisible({ timeout: 5000 });

    // 3. Host moderation: Host mutes Guest Alice
    await hostPage.click('button[title="Participants"]');
    const muteAliceButton = hostPage.locator('button[title="Mute participant"]').first();
    await muteAliceButton.click();

    // Alice should receive muted state notification / mic state update
    await expect(guest1Page.locator('button[title="Unmute microphone"]')).toBeVisible({ timeout: 5000 });

    // 4. Refresh and Rejoin: Guest Bob reloads the page
    await guest2Page.reload();
    await guest2Page.fill('input[placeholder="Enter your name"]', 'Guest Bob');
    await guest2Page.getByPlaceholder('Enter passcode').fill('481950');
    await guest2Page.click('button:has-text("Join Meeting")');
    await guest2Page.waitForURL(`**/room/${roomId}/live`);

    // Assert no duplicate or phantom tiles exist after reload
    await expectMedia([hostPage, guest1Page, guest2Page]);

    // Local media echoes must not create a second self tile.
    await hostPage.getByTitle('Mute microphone', { exact: true }).click();
    await expect(guest2Page.getByText('Guest Alice', { exact: true }).first()).toBeVisible();
    await guest2Page.getByTitle('Leave meeting').click();
    await expect(guest2Page).toHaveURL('/');
    for (const page of [hostPage, guest1Page]) {
      await expect(page.locator('video')).toHaveCount(2);
      await expect(page.getByText('Participant', { exact: true })).toHaveCount(0);
      await expect(page.getByText('Guest Bob', { exact: true })).toHaveCount(0);
    }

    // Alice inherits host controls without getting a placeholder for herself.
    await hostPage.getByTitle('Leave meeting').click();
    await expect(hostPage).toHaveURL('/dashboard');
    await expect(guest1Page.getByText('Host', { exact: true }).first()).toBeVisible();
    await expect(guest1Page.locator('video')).toHaveCount(1);
    await expect(guest1Page.getByText('Participant', { exact: true })).toHaveCount(0);

    // Teardown
    await hostContext.close();
    await guest1Context.close();
    await guest2Context.close();
  });

  test('waiting guests never get a tile until admitted, and closing a guest tab removes it', async ({ browser }) => {
    const host = await browser.newPage({ permissions: ['camera', 'microphone'] });
    const guest = await browser.newPage({ permissions: ['camera', 'microphone'] });
    await useTestMedia(host);
    await useTestMedia(guest);
    try {
      await host.goto('/register');
      await host.fill('input[type="text"]', 'Waiting Host');
      await host.fill('input[type="email"]', `host_${Date.now()}@example.com`);
      await host.fill('#new-password', 'a different test phrase');
      await host.fill('#confirm-password', 'a different test phrase');
      await host.click('button[type="submit"]');
      await host.getByText('+ New Meeting').click();
      await host.locator('#waitingRoom').check();
      await host.getByText('Start Meeting', { exact: true }).click();
      await host.waitForURL(/\/room\//);
      const roomUrl = host.url();
      await host.getByText('Join Meeting', { exact: true }).click();
      await expect(host.locator('video')).toHaveCount(1);
      const historyRequests = [];
      guest.on('request', req => {
        if (req.url().endsWith('/messages')) historyRequests.push(req.url());
      });
      await guest.goto(roomUrl);
      await guest.getByPlaceholder('Enter your name').fill('Lobby Guest');
      await guest.getByText('Join Meeting', { exact: true }).click();
      await expect(guest.getByText('Waiting to be admitted')).toBeVisible();
      await expect(guest.getByTitle('Chat')).toHaveCount(0);
      expect(historyRequests).toHaveLength(0);
      await expect(host.locator('video')).toHaveCount(1);
      await host.getByRole('button', {name: 'Admit', exact: true}).click();
      await expectMedia([host, guest]);
      expect(historyRequests.length).toBeGreaterThan(0);
      await guest.getByTitle('Turn off camera').click();
      await expect(host.getByText('Lobby Guest', { exact: true }).first()).toBeVisible();
      await guest.close();
      await expect(host.locator('video')).toHaveCount(1);
      await host.getByTitle('Participants').click();
      await expect(host.getByText('Participants (1)')).toBeVisible();
      await expect(host.getByText('Participant', { exact: true })).toHaveCount(0);
      await host.getByTitle('Participants').click();
      const micOnly = await browser.newPage();
      try {
        await useTestMedia(micOnly, false);
        await micOnly.goto(roomUrl);
        await micOnly.getByPlaceholder('Enter your name').fill('Audio Guest');
        await micOnly.getByText('Join Meeting', { exact: true }).click();
        await host.getByRole('button', {name: 'Admit', exact: true}).click();
        await expect(micOnly.getByTitle('Turn on camera')).toBeVisible();
        await expect.poll(() => host.locator('video').nth(1).evaluate(v =>
          v.srcObject?.getAudioTracks().some(t => t.readyState === 'live' && !t.muted)
        ), { timeout: 15000 }).toBe(true);
        await micOnly.getByTitle('Share screen').click();
        await expect.poll(() => host.locator('video').nth(1).evaluate(v => v.videoWidth), { timeout: 15000 }).toBe(640);
        await micOnly.getByTitle('Stop sharing screen').click();
        await expect(host.locator('video').nth(1)).toBeHidden();
        await micOnly.getByTitle('Leave meeting').click();
        await expect(host.locator('video')).toHaveCount(1);
      } finally {
        await micOnly.close();
      }
    } finally {
      if (!guest.isClosed()) await guest.close();
      await host.close();
    }
  });
});
