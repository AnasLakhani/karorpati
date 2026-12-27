# Security

Please report a weakness privately: open the **Security** tab of this repository and choose **Report a vulnerability**. If there is no such button, open an issue that only says that you have found something, without any details, and we will find a private way to talk. Please never describe a weakness in public before it is repaired.

Most interesting are ways to read or disturb online rooms without knowing their number, to take over the seat of another player, to run foreign code in the game, or to bring words, links or pictures of one's own onto the screens of others. The room server is in `server/`, the checks of everything that arrives from outside are in `game/js/check.js`.

Known and accepted: whoever knows the number of a room can join it, and friends who play together can cheat or spoil the game for each other.

Only the newest version is supported.
