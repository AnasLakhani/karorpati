# Security

Please report a weakness privately: open the **Security** tab of this repository and choose **Report a vulnerability**. Please do not open a public issue for it.

Most interesting are ways to read or disturb online rooms without knowing their number, to take over the seat of another player, to run foreign code in the game, or to bring words, links or pictures of one's own onto the screens of others. The room server is in `server/`, the checks of everything that arrives from outside are in `game/js/check.js`.

Known and accepted: whoever knows the number of a room can join it, and friends who play together can cheat or spoil the game for each other.

Only the newest version is supported.
