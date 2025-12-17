# Vibe Game 3.0: Ethereal Evolution 🌌

**Vibe Game** is a high-speed **Action Roguelite** running entirely in the browser. Survive the Void, evolve your form, defeat the Gatekeeper, and break the laws of physics with Chaos Artifacts.

![Vibe Game](/Users/vansh/Desktop/Code/vibe-game/icon-192.png)

## 🎮 How to Play

**Objective**: Survive, Score, and Evolve. 

### Controls
- **SPACE / TAP**: Flap / Jump
- **SHIFT / RIGHT CLICK**: Use Active Ability
- **R**: Restart
- **M**: Mute Audio

### Strategies
- **Collect** flashing orbs to evolve your form.
- **Shoot** enemies with `Void Shot` (Form 2) or `Plasma Shields` (Artifact).
- **Shop** at the Game Over screen to buy permanent upgrades.

---

## 🚀 Features

### 1. Evolution System
- **Spirit (Form 1)**: Agile, `Phase Shift` (Invincibility).
- **Phantom (Form 2)**: Aggressive, `Void Shot` (Destroys Enemies).
- **Wraith (Form 3)**: Ultimate, `Time Freeze` (Slows the World).

### 2. Roguelite Progression
- **Essence**: Earn 10x Essence for every point scored.
- **The Void Market**: Spend Essence on:
    - **Extra Hearts**: Survive longer.
    - **Flux Capacitor**: Reduce ability cooldowns.

### 3. Chaos Artifacts (New in v3.0)
- **🌌 Gravity Core**: Tapping jump **INVERTS GRAVITY**. Walk on the ceiling.
- **⏳ Chrono Crystal**: **SUPERHOT** mode. Time moves only when you move.
- **🛡️ Plasma Shield**: Orbiting energy orbs that destroy enemies on contact.

### 4. Boss Battles
- **The Gatekeeper**: A massive entity that appears at **500 Score**. Defeat it to advance level difficulty.

---

## 🛠️ Installation & Tech Stack

### Tech Stack
- **HTML5 Canvas** (No external game engines)
- **Vanilla JavaScript** (ES6+)
- **Web Audio API** (Procedural Sound Synthesis)
- **PWA** (Installable on iOS/Android)

### Running Locally
1. Clone the repository.
2. Run a local server (required for Audio/Modules):
   ```bash
   python3 -m http.server 8080
   ```
3. Open `http://localhost:8080` in your browser.

---

## 📱 PWA Support
This game is a Progressive Web App. You can install it on your phone:
- **iOS**: Share -> Add to Home Screen.
- **Android**: Chrome Menu -> Install App.
