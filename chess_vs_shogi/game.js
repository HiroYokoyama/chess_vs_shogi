const BOARD_SIZE = 9;
const TYPE_CHESS = 'chess';
const TYPE_SHOGI = 'shogi';

class Piece {
    constructor(type, name, isOwnerChess) {
        this.type = type; // 'chess' or 'shogi'
        this.name = name; // 'K', 'Q', 'P', 'Gyoku', 'Hisha', etc.
        this.isOwnerChess = isOwnerChess; // true if owned by Chess player (White/Bottom), false if Shogi (Black/Top)
        this.promoted = false;
    }

    getdisplayName() {
        return this.name; // Can replace with unicode symbols later
    }
}

class Board {
    constructor() {
        this.grid = Array(BOARD_SIZE).fill(null).map(() => Array(BOARD_SIZE).fill(null));
        this.setupBoard();
    }

    setupBoard() {
        // Clear board
        for (let y = 0; y < BOARD_SIZE; y++) {
            for (let x = 0; x < BOARD_SIZE; x++) {
                this.grid[y][x] = null;
            }
        }

        // Setup Chess (Bottom, ranks 7,8 for 0-indexed?? No, let's use standard:
        // y=0 is Top (Shogi side), y=8 is Bottom (Chess side)

        // --- Chess Setup (Centered on Files 1-8, leaving File 0 or 8 empty? Let's center on indices 0-7 or 1-8?)
        // 9 columns. Chess has 8 columns. Let's place Chess on x=0 to x=7 (inclusive) or x=0.5?
        // Let's place Chess on x=0 to x=7. x=8 is empty.
        // OR center it: x=0 empty, place x=1..8.
        const chessOffsetX = 0;

        // Pawns
        for (let i = 0; i < 8; i++) {
            this.grid[6][i + chessOffsetX] = new Piece(TYPE_CHESS, 'P', true); // Rank 7 (index 6) ? Chess pawns are usually rank 2. 
            // WAIT. Board is 9x9.
            // Shogi: Ranks 1-3 (Indices 0-2).
            // Chess: Ranks 8-9 (Indices 7-8).
            // Let's put Chess Pawns on y=7, Pieces on y=8.
            this.grid[7][i + chessOffsetX] = new Piece(TYPE_CHESS, 'P', true);
        }
        // Pieces
        const chessRow = ['R', 'N', 'B', 'Q', 'K', 'B', 'N', 'R'];
        for (let i = 0; i < 8; i++) {
            this.grid[8][i + chessOffsetX] = new Piece(TYPE_CHESS, chessRow[i], true);
        }

        // --- Shogi Setup (Indices 0-2)
        // Shogi 9x9. Full width.
        // y=0: L N S G K G S N L
        // y=1: _ R _ _ _ _ _ B _
        // y=2: P P P P P P P P P
        const shogiOrder = ['L', 'N', 'S', 'G', 'K', 'G', 'S', 'N', 'L'];
        for (let i = 0; i < 9; i++) {
            this.grid[0][i] = new Piece(TYPE_SHOGI, shogiOrder[i], false);
            this.grid[2][i] = new Piece(TYPE_SHOGI, 'P', false);
        }
        this.grid[1][1] = new Piece(TYPE_SHOGI, 'R', false); // Hisha
        this.grid[1][7] = new Piece(TYPE_SHOGI, 'B', false); // Kaku
    }

    movePiece(fromX, fromY, toX, toY, onCapture) {
        const piece = this.grid[fromY][fromX];
        const target = this.grid[toY][toX];

        // Handle capture
        if (target) {
            if (onCapture) onCapture(target);
            console.log(`Captured ${target.name}`);
        }

        this.grid[toY][toX] = piece;
        this.grid[fromY][fromX] = null;

        // TODO: Handle promotion
    }
}

class Game {
    constructor() {
        this.board = new Board();
        this.turnCounter = 0;
        this.isChessTurn = true;
        this.selectedCell = null; // {x, y}
        this.selectedHandPiece = null; // 'P', 'R', etc.
        this.legalMoves = []; // Array of {x, y}

        // Shogi Hand: Map of piece name to count
        this.shogiHand = {
            'P': 0, 'L': 0, 'N': 0, 'S': 0, 'G': 0, 'B': 0, 'R': 0
        };

        this.updateTurnUI();
        this.render();
    }

    handleHandClick(pieceName) {
        if (this.isChessTurn) return; // Chess has no hand drops in this variant
        if (this.shogiHand[pieceName] > 0) {
            this.selectedHandPiece = pieceName;
            this.selectedCell = null;
            this.legalMoves = this.calculateLegalDrops(pieceName);
            this.render();
        }
    }

    handleCellClick(x, y) {
        const clickedPiece = this.board.grid[y][x];
        const isCurrentPlayerPiece = clickedPiece && clickedPiece.isOwnerChess === this.isChessTurn;

        if (this.selectedHandPiece) {
            // Try to drop
            if (this.isLegalMove(null, null, x, y)) {
                this.executeDrop(this.selectedHandPiece, x, y);
                // drop executed, proceed to render

            } else {
                if (isCurrentPlayerPiece) {
                    this.selectedHandPiece = null;
                    this.selectCell(x, y);
                } else {
                    this.selectedHandPiece = null;
                    this.legalMoves = [];
                }
            }
        } else if (this.selectedCell) {
            // Try to move
            if (this.isLegalMove(this.selectedCell.x, this.selectedCell.y, x, y)) {
                // Check Promotion BEFORE moving (or during?)
                // Actually, movePiece updates the board. We need to check if promotion data is needed.

                const sX = this.selectedCell.x;
                const sY = this.selectedCell.y;
                const piece = this.board.grid[sY][sX];

                let promote = false;

                // CHESS PROMOTION
                if (piece.type === TYPE_CHESS && piece.name === 'P') {
                    // Moving to Top Rank (y=0 for Chess (Bottom))
                    // Wait, Chess is Bottom (y=7,8 is start). Moving UP to y=0? move dir is -1.
                    // Yes. piece.isOwnerChess is true.
                    if (y === 0) {
                        // Promote!
                        const choice = prompt("Promotion? (Q, R, B, N)", "Q");
                        const valid = ['Q', 'R', 'B', 'N'];
                        // If cancel or invalid, default to Q? or force retry? 
                        // Let's default to Q.
                        let pName = (choice || 'Q').toUpperCase();
                        if (!valid.includes(pName)) pName = 'Q';
                        piece.name = pName;
                        // For Chess, name change implies promotion status (Queen moves differently)
                        // No separate 'promoted' flag needed for movement, but maybe for consistency?
                        // Chess promotion changes identity.
                    }
                }

                // SHOGI PROMOTION
                if (piece.type === TYPE_SHOGI) {
                    // Shogi is Top (y=0..2). Promotion Zone is y >= 6 (last 3 ranks: 6, 7, 8).
                    // Or if Shogi was Bottom (impossible here), it would be y <= 2.
                    // Shogi moves DOWN (y increase).

                    const isZone = (r) => r >= 6;
                    const canPromote = ['P', 'L', 'N', 'S', 'R', 'B'].includes(piece.name) && !piece.promoted;

                    if (canPromote && (isZone(sY) || isZone(y))) {
                        // Enters, leaves, or moves within zone.

                        // Check Forced Promotion
                        let forced = false;
                        if (piece.name === 'P' || piece.name === 'L') {
                            if (y === 8) forced = true; // No future moves possible
                        }
                        if (piece.name === 'N') {
                            if (y >= 7) forced = true; // No future moves
                        }

                        if (forced) {
                            promote = true;
                        } else {
                            if (confirm("成りますか？ (Promote?)")) {
                                promote = true;
                            }
                        }
                    }
                }

                if (promote) piece.promoted = true;

                this.board.movePiece(sX, sY, x, y, (captured) => this.handleCapture(captured));
                this.endTurn();
                this.selectedCell = null;
                this.legalMoves = [];
            } else if (isCurrentPlayerPiece) {
                // Change selection
                this.selectCell(x, y);
            } else {
                // Deselect
                this.selectedCell = null;
                this.legalMoves = [];
            }
        } else if (isCurrentPlayerPiece) {
            // Select
            this.selectCell(x, y);
        }
        this.render();
    }

    selectCell(x, y) {
        this.selectedCell = { x, y };
        this.selectedHandPiece = null;
        this.legalMoves = this.calculateLegalMoves(x, y);
    }

    calculateLegalMoves(x, y) {
        const moves = [];
        const piece = this.board.grid[y][x];
        if (!piece) return [];

        const isChess = piece.type === TYPE_CHESS;
        // Direction multiplier: -1 for Chess (Bottom->Top), 1 for Shogi (Top->Bottom)
        // Chess starts at y=8 (Index 8), moves to y=0. forward is -1.
        // Shogi starts at y=0, moves to y=8. forward is +1.
        const fwd = piece.isOwnerChess ? -1 : 1;

        const addMove = (tx, ty) => {
            if (tx >= 0 && tx < BOARD_SIZE && ty >= 0 && ty < BOARD_SIZE) {
                const target = this.board.grid[ty][tx];
                if (!target) {
                    moves.push({ x: tx, y: ty });
                    return true; // Continue sliding
                } else if (target.isOwnerChess !== piece.isOwnerChess) {
                    moves.push({ x: tx, y: ty });
                    return false; // Stop sliding (captured)
                } else {
                    return false; // Stop sliding (blocked by friend)
                }
            }
            return false; // Out of bounds
        };

        const addSlide = (dx, dy) => {
            let cx = x + dx;
            let cy = y + dy;
            while (addMove(cx, cy)) {
                if (this.board.grid[cy][cx]) break; // Captured enemy, stop
                cx += dx;
                cy += dy;
            }
        };

        const addStep = (dx, dy) => addMove(x + dx, y + dy);

        if (isChess) {
            switch (piece.name) {
                case 'P': // Pawn
                    // Move forward 1
                    if (this.isEmpty(x, y + fwd)) {
                        moves.push({ x: x, y: y + fwd });
                        // Double move if at start rank (Chess Rank 2 -> y=7 for Bottom)
                        if (y === 7 && this.isEmpty(x, y + fwd * 2)) {
                            moves.push({ x: x, y: y + fwd * 2 });
                        }
                    }
                    // Capture
                    [[1, fwd], [-1, fwd]].forEach(([dx, dy]) => {
                        if (this.isEnemy(x + dx, y + dy, piece.isOwnerChess)) {
                            moves.push({ x: x + dx, y: y + dy });
                        }
                    });
                    break;
                case 'R': // Rook
                    [[0, 1], [0, -1], [1, 0], [-1, 0]].forEach(([dx, dy]) => addSlide(dx, dy));
                    break;
                case 'N': // Knight
                    [[1, 2], [2, 1], [-1, 2], [-2, 1], [1, -2], [2, -1], [-1, -2], [-2, -1]].forEach(([dx, dy]) => addStep(dx, dy));
                    break;
                case 'B': // Bishop
                    [[1, 1], [1, -1], [-1, 1], [-1, -1]].forEach(([dx, dy]) => addSlide(dx, dy));
                    break;
                case 'Q': // Queen
                    [[0, 1], [0, -1], [1, 0], [-1, 0], [1, 1], [1, -1], [-1, 1], [-1, -1]].forEach(([dx, dy]) => addSlide(dx, dy));
                    break;
                case 'K': // King
                    [[0, 1], [0, -1], [1, 0], [-1, 0], [1, 1], [1, -1], [-1, 1], [-1, -1]].forEach(([dx, dy]) => addStep(dx, dy));
                    break;
            }
        } else {
            // SHOGI

            // Gold logic (shared by many promoted pieces)
            const moveGold = () => {
                // Orthogonal 4 + Diagonal Forward 2
                // Fwd, Bwd, Left, Right + FwdLeft, FwdRight
                [[0, fwd], [0, -fwd], [1, 0], [-1, 0], [1, fwd], [-1, fwd]].forEach(([dx, dy]) => addStep(dx, dy));
            };

            if (['P', 'L', 'N', 'S'].includes(piece.name) && piece.promoted) {
                // Tokin, Narikyo, Narikei, Narigin -> Move like Gold
                moveGold();
            } else {
                switch (piece.name) {
                    case 'P': // Fu (Pawn)
                        addStep(0, fwd);
                        break;
                    case 'L': // Kyosha (Lance) - Slide forward only
                        addSlide(0, fwd);
                        break;
                    case 'N': // Keima (Knight) - Jump forward 2, side 1
                        addStep(1, fwd * 2);
                        addStep(-1, fwd * 2);
                        break;
                    case 'S': // Gin (Silver)
                        // Fwd, FwdLeft, FwdRight, BackLeft, BackRight.
                        [[0, fwd], [1, fwd], [-1, fwd], [1, -fwd], [-1, -fwd]].forEach(([dx, dy]) => addStep(dx, dy));
                        break;
                    case 'G': // Kin (Gold)
                        moveGold();
                        break;
                    case 'K': // Osho (King)
                        [[0, 1], [0, -1], [1, 0], [-1, 0], [1, 1], [1, -1], [-1, 1], [-1, -1]].forEach(([dx, dy]) => addStep(dx, dy));
                        break;
                    case 'B': // Kaku (Bishop)
                        [[1, 1], [1, -1], [-1, 1], [-1, -1]].forEach(([dx, dy]) => addSlide(dx, dy));
                        if (piece.promoted) {
                            // Horse: Bishop + Orthogonal Step 1
                            [[0, 1], [0, -1], [1, 0], [-1, 0]].forEach(([dx, dy]) => addStep(dx, dy));
                        }
                        break;
                    case 'R': // Hisha (Rook)
                        [[0, 1], [0, -1], [1, 0], [-1, 0]].forEach(([dx, dy]) => addSlide(dx, dy));
                        if (piece.promoted) {
                            // Dragon: Rook + Diagonal Step 1
                            [[1, 1], [1, -1], [-1, 1], [-1, -1]].forEach(([dx, dy]) => addStep(dx, dy));
                        }
                        break;
                }
            }
        }

        return moves;
    }

    executeDrop(pieceName, x, y) {
        if (this.shogiHand[pieceName] > 0) {
            this.shogiHand[pieceName]--;
            // Shogi drops are always unpromoted, owned by Shogi (false)
            this.board.grid[y][x] = new Piece(TYPE_SHOGI, pieceName, false);
            this.selectedHandPiece = null;
            this.legalMoves = [];
            this.endTurn();
        }
    }

    handleCapture(capturedPiece) {
        if (capturedPiece.name === 'K') {
            alert((!this.isChessTurn ? "Shogi" : "Chess") + " Wins! King Captured.");
            location.reload();
            return;
        }

        if (!this.isChessTurn) { // Shogi's turn
            // Captured piece always reverts to unpromoted in hand
            let name = capturedPiece.name;
            if (capturedPiece.type === TYPE_CHESS) {
                const converted = this.convertChessToShogi(name);
                if (converted) name = converted;
                else return; // Should not happen if map covers all
            }
            // Shogi capture: Piece enters hand unpromoted
            this.shogiHand[name]++;
        }
    }

    convertChessToShogi(chessName) {
        const map = {
            'Q': 'R', 'R': 'R', 'B': 'B', 'N': 'N', 'P': 'P'
        };
        return map[chessName] || null;
    }

    calculateLegalDrops(pieceName) {
        const moves = [];
        for (let y = 0; y < BOARD_SIZE; y++) {
            for (let x = 0; x < BOARD_SIZE; x++) {
                if (this.board.grid[y][x] === null) {
                    if (this.isLegalDrop(pieceName, x, y)) {
                        moves.push({ x, y });
                    }
                }
            }
        }
        return moves;
    }

    isLegalDrop(pieceName, x, y) {
        // Shogi Drop Rules:
        if (pieceName === 'P' || pieceName === 'L') {
            if (y === 8) return false;
        }
        if (pieceName === 'N') {
            if (y >= 7) return false;
        }
        // Nifu
        if (pieceName === 'P') {
            for (let r = 0; r < BOARD_SIZE; r++) {
                const p = this.board.grid[r][x];
                if (p && p.type === TYPE_SHOGI && p.name === 'P' && !p.promoted && !p.isOwnerChess) {
                    return false;
                }
            }
        }
        return true;
    }

    isEmpty(x, y) {
        if (x < 0 || x >= BOARD_SIZE || y < 0 || y >= BOARD_SIZE) return false;
        return this.board.grid[y][x] === null;
    }

    isEnemy(x, y, myOwner) {
        if (x < 0 || x >= BOARD_SIZE || y < 0 || y >= BOARD_SIZE) return false;
        const target = this.board.grid[y][x];
        return target && target.isOwnerChess !== myOwner;
    }

    isLegalMove(fromX, fromY, toX, toY) {
        return this.legalMoves.some(m => m.x === toX && m.y === toY);
    }

    endTurn() {
        this.isChessTurn = !this.isChessTurn;
        this.updateTurnUI();
    }

    updateTurnUI() {
        const text = this.isChessTurn ? "Chess" : "Shogi";
        const indicator = document.getElementById('turn-indicator');
        if (indicator) indicator.innerText = text;

        const shogiContainer = document.getElementById('shogi-hand');
        const chessContainer = document.getElementById('chess-info');

        if (this.isChessTurn) {
            chessContainer.classList.add('active-turn');
            shogiContainer.classList.remove('active-turn');
        } else {
            shogiContainer.classList.add('active-turn');
            chessContainer.classList.remove('active-turn');
        }
    }

    render() {
        // Render Hand
        const handEl = document.getElementById('shogi-hand-pieces');
        if (handEl) {
            handEl.innerHTML = '';
            for (const [name, count] of Object.entries(this.shogiHand)) {
                if (count > 0) {
                    const el = document.createElement('div');
                    el.className = 'hand-piece piece shogi'; // removed shogi-style, using shogi like board
                    el.textContent = this.getShogiSymbol(name) + (count > 1 ? ` x${count}` : '');
                    if (this.selectedHandPiece === name) el.classList.add('selected');
                    el.onclick = () => this.handleHandClick(name);
                    handEl.appendChild(el);
                }
            }
        }

        const boardEl = document.getElementById('board');
        boardEl.innerHTML = '';

        for (let y = 0; y < BOARD_SIZE; y++) {
            for (let x = 0; x < BOARD_SIZE; x++) {
                const cell = document.createElement('div');
                cell.className = 'cell';
                if ((x + y) % 2 === 1) cell.classList.add('dark'); // Optional checkerboard

                const piece = this.board.grid[y][x];
                if (piece) {
                    const pieceEl = document.createElement('div');
                    pieceEl.className = `piece ${piece.type} ${piece.isOwnerChess ? 'chess' : 'shogi-style'}`;
                    if (!piece.isOwnerChess) pieceEl.classList.add('enemy'); // Shogi is top, facing down

                    if (piece.type === TYPE_SHOGI) {
                        pieceEl.textContent = this.getShogiSymbol(piece.name, piece.promoted);
                        pieceEl.classList.add('shogi'); // Apply wedge shape
                        if (piece.isOwnerChess === false) pieceEl.classList.add('enemy');
                        if (piece.promoted) pieceEl.classList.add('promoted');
                    } else {
                        pieceEl.textContent = this.getChessSymbol(piece.name);
                        pieceEl.classList.add('chess');
                        pieceEl.classList.add(piece.isOwnerChess ? 'white' : 'black');
                    }
                    cell.appendChild(pieceEl);
                }

                if (this.selectedCell && this.selectedCell.x === x && this.selectedCell.y === y) {
                    cell.classList.add('selected');
                }
                if (this.locationInList(x, y, this.legalMoves)) {
                    cell.classList.add('legal-move');
                }

                cell.onclick = () => this.handleCellClick(x, y);
                boardEl.appendChild(cell);
            }
        }
    }

    locationInList(x, y, list) {
        return list.some(p => p.x === x && p.y === y);
    }

    getChessSymbol(name) {
        const symbols = {
            'K': '♔', 'Q': '♕', 'R': '♖', 'B': '♗', 'N': '♘', 'P': '♙'
        };
        return symbols[name] || name;
    }

    getShogiSymbol(name, promoted) {
        // Kanji for Shogi
        let map = {
            'K': '王', 'R': '飛', 'B': '角', 'G': '金', 'S': '銀', 'N': '桂', 'L': '香', 'P': '歩'
        };
        if (promoted) {
            map = {
                'P': 'と', 'L': '杏', 'N': '圭', 'S': '全', 'R': '龍', 'B': '馬',
            };
            return map[name] || name; // Default to unpromoted name if something weird happens, though Gold/King don't promote
        }
        return map[name] || name;
    }
}

// Init
window.onload = () => {
    window.game = new Game();
};
