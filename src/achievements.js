// Achievements: earned in games, seasons and drafts. Each one counts how many times you've done it
// (store.meta.ach = { id: times }). The checks are plain functions of a game entry, a finished season
// summary or a drafted lineup, so finished seasons from before achievements existed are credited too.
// Milestones (a career total, a number of titles) are earned once.
import { store } from './store.js';
import { SLOTS, DEF_GROUPS, FRANCHISES, rankOf } from './db.js';
import { lineupOvr, teamRatings } from './sim/ratings.js';
import { gameMarks } from './sim/summary.js';

export const SECTIONS = [
  ['theme', 'Themes'],
  ['game', 'Games'],
  ['score', 'Funny scores'],
  ['player', 'Big days'],
  ['stats', 'Big seasons'],
  ['season', 'Seasons'],
  ['title', 'Championships'],
  ['draft', 'Drafts'],
  ['career', 'Career'],
  ['days', 'Game days'],
  ['collect', 'Collecting'],
];

// Each achievement unlocks a title for your player card; many add an emblem or a background too
// (drawn in src/cards). `bad` ones are for things that go wrong. The Themes section unlocks the game's other looks
// (src/themes.js): `need` is how many times the thing has to be done, shown as a progress bar.
const list = [];
let section = '';
const A = (id, icon, name, desc, title, { e, s, bad } = {}) =>
  list.push({ id, sec: section, icon, name, desc, title, ...(e && { emblem: e }), ...(s && { style: s }), ...(bad && { bad }) });
const T = (theme, icon, name, need, desc, title) =>
  list.push({ id: 't_' + theme, sec: 'theme', icon, name, desc, title, theme, need });

// Each asks for something different, so no single game or season unlocks a pile of them (tools/theme_test.mjs plays
// careers to check). Half reward years of play, half are one hard feat.
T('snow', 'shield', 'Frozen Solid', 1, 'Win a playoff game where neither team scores more than 17', 'Frozen Solid');
T('groovy', 'respin', 'Far Out', 1, 'Win a title with 3 or more players from the 1970s', 'Far Out');
T('tailgate', 'calendar', 'Season Tickets', 6, 'Win a game on 6 different Sundays', 'Parking Lot Legend');
T('comic', 'flame', 'Ka-Boom!', 1, 'Your RB, WR and TE each break a play of 50+ yards in one game', 'Super Team-Up');
T('waxpack', 'roster', 'Complete the Set', 50, 'Draft 50 different players from the all-time top 10 at their position', 'Card Collector');
T('pocket', 'play', 'Glued to the Screen', 30, 'Watch 30 games live from kickoff to the final whistle', 'Glued to the Screen');
T('retropc', 'check', 'No Error Messages', 5, 'Go 5 games in a row without a turnover in one season', 'Bug Free');
T('varsity', 'roster', 'Hometown Heroes', 3, "Win 3 titles with a player from your home city's team", 'Big Man on Campus');
T('leather', 'ball', 'Cloud of Dust', 10, 'Win 10 games without throwing a touchdown pass', 'Three Yards and a Cloud of Dust');
T('chalk', 'scout', 'By the Book', 3, 'Win 3 titles on Legend without using a scout or a re-spin', 'Wrote the Playbook');
T('synthwave', 'bolt', 'Never Look Back', 1, 'Win a title on Pro or harder without ever trailing in the playoffs', 'Never Looked Back');
T('haunted', 'star', 'Back from the Dead', 1, 'Win a title after losing 2 games in a row that season', 'Back from the Dead');
T('arcade', 'flame', 'High Score', 25, 'Score 50 or more points in 25 different games', 'High Score');
T('jumbotron', 'ledger', 'Every Which Way', 250, 'Win by 250 different final scores', 'Seen Every Score');
T('gold', 'crown', 'Bronze Bust', 3, 'Win 3 titles on G.O.A.T.', 'Immortal');

section = 'game';
A('comeback', 'bolt', 'Comeback Kids', 'Win after trailing by 21 or more', 'Never Out of It', { e: 'phoenix', s: 'flames' });
A('rally', 'bolt', 'Rally', 'Win after trailing by 14 or more', 'Rally Cap', { e: 'bell' });
A('otwin', 'clock', 'Sudden Death', 'Win in overtime', 'Overtime Hero', { e: 'stopwatch' });
A('tie', 'equal', 'Kiss Your Sister', 'Finish a game tied', 'Nobody Wins', { e: 'yinyang', s: 'split' });
A('squeaker', 'check', 'By a Hair', 'Win by exactly one point', 'By a Hair');
A('three', 'check', 'Field Goal Game', 'Win by exactly three points', 'Leave It to the Kicker', { e: 'goalpost' });
A('shutout', 'shield', 'Shutout', 'Win without allowing a point', 'Goose Egg', { e: 'egg', s: 'brick' });
A('rout', 'flame', 'Mercy Rule', 'Win by 35 or more', 'No Mercy', { s: 'tape' });
A('rout50', 'flame', 'Call Off the Dogs', 'Win by 50 or more', 'Unfair', { e: 'monster', s: 'lava' });
A('fifty', 'flame', 'Half a Hundred', 'Score 50 or more points', 'Half a Hundred');
A('sixty', 'flame', 'Broken Scoreboard', 'Score 60 or more points', 'Broke the Scoreboard', { e: 'scoreboard' });
A('shootout', 'bolt', 'Shootout', 'Win a game where both teams score 35 or more', 'Last One Standing', { e: 'popcorn' });
A('ugly', 'check', 'Winning Ugly', 'Win while scoring 13 or fewer', 'Ugly but It Counts');
A('allkicks', 'check', 'Three at a Time', 'Win without scoring a touchdown', 'Three at a Time', { e: 'cleat' });
A('giant', 'star', 'Giant Killer', 'Beat a team rated 5+ higher than you', 'Giant Killer', { e: 'dino' });
A('roadrout', 'flame', 'Bad Guests', 'Win on the road by 21 or more', 'Road Warrior', { s: 'road' });
A('clean', 'shield', 'Safe Hands', 'Win with no turnovers while forcing 3 or more', 'Safe Hands', { e: 'glove' });
A('takeaways', 'shield', 'Give Me That', 'Force 5 or more turnovers in a game', 'Give Me That', { e: 'mask' });
A('yards600', 'bolt', 'Video Game Numbers', 'Gain 600 or more yards in a game', 'Video Game Numbers', { s: 'neon' });
A('wall', 'shield', 'Brick Wall', 'Hold a team under 125 yards', 'Brick Wall', { e: 'wall' });
A('playoffot', 'clock', 'Instant Classic', 'Win a playoff game in overtime', 'Instant Classic', { s: 'lights' });
A('playoffrally', 'bolt', 'Season on the Line', 'Win a playoff game after trailing by 14 or more', 'Ice in My Veins', { e: 'snowflake' });
A('collapse', 'slump', 'Choke Job', 'Lose after leading by 21 or more', 'Choke Artist', { e: 'clown', bad: true });
A('blanked', 'zero', 'Blanked', 'Get shut out', 'Zero Points', { e: 'ghost', bad: true });
A('otloss', 'slump', 'Heartbreaker', 'Lose in overtime', 'Heartbroken', { bad: true });
A('lossby1', 'slump', 'One Point Short', 'Lose by exactly one point', 'So Close It Hurts', { s: 'storm', bad: true });
A('trap', 'slump', 'Trap Game', 'Lose to a team rated 10+ lower than you', "Looked Past 'Em", { e: 'cactus', bad: true });
A('giveaway', 'slump', 'Butterfingers', 'Turn it over 5 or more times in a game', 'Butterfingers', { e: 'soap', s: 'slime', bad: true });
A('crushed', 'slump', 'Turn It Off', 'Lose by 35 or more', "I Don't Want to Talk About It", { e: 'eightball', bad: true });

section = 'score';
A('blackjack', 'star', 'Blackjack', 'Win with exactly 21 points', 'Blackjack', { e: 'spade' });
A('answer', 'star', 'The Answer', 'Win with exactly 42 points', 'The Answer Is 42', { e: 'planet', s: 'stars' });
A('thirteen', 'star', 'Not Superstitious', 'Win with exactly 13 points', 'Not Superstitious', { e: 'blackcat' });
A('sevens', 'star', 'Lucky Sevens', "Win when both teams' scores are multiples of 7", 'Lucky Sevens', { e: 'slots' });
A('mirror', 'star', 'Mirror Image', 'Win by a score that mirrors itself, like 31-13', 'Mirror Image', { s: 'chrome' });
A('double', 'star', 'Double Trouble', 'Win with exactly twice their points', 'Double Trouble');
A('weird', 'star', 'Weird Math', 'Finish on 5, 8, 11, 15, 18 or 25 points', 'Weird Math', { e: 'brain' });

section = 'player';
A('airraid', 'ball', 'Air Raid', 'Your QB throws 5+ touchdowns in a game', 'Air Raid', { e: 'rocket', s: 'waves' });
A('gun400', 'ball', 'Let It Fly', 'Your QB throws for 400+ yards in a game', 'Gunslinger');
A('gun500', 'ball', 'Cannon Arm', 'Your QB throws for 500+ yards in a game', 'Cannon Arm', { e: 'cannon' });
A('clean4', 'ball', 'Surgical', 'Your QB throws 4+ touchdowns and no interceptions', 'Surgical', { e: 'halo', s: 'marble' });
A('sharp', 'ball', 'Sharpshooter', 'Your QB completes 90% or more on 20+ throws', 'Sharpshooter', { e: 'bullseye' });
A('wheels', 'bolt', 'Happy Feet', 'Your QB runs for 50+ yards in a game', 'Happy Feet', { s: 'leopard' });
A('ground', 'ball', 'Ground and Pound', 'A player runs for 200+ yards in a game', 'Ground and Pound', { e: 'truck' });
A('gone', 'bolt', 'Gone', 'Break a run of 70 yards or more', 'Gone', { s: 'speed' });
A('deep', 'ball', 'Deep Threat', 'A player catches 200+ yards in a game', 'Deep Threat', { s: 'leather' });
A('bomb', 'bolt', 'Bombs Away', 'Complete a pass of 75 yards or more', 'Bombs Away');
A('bigtarget', 'ball', 'Big Target', 'Your tight end has 100+ yards in a game', 'Big Target', { s: 'argyle' });
A('hattrick', 'star', 'Hat Trick', 'One player runs or catches 3+ touchdowns in a game', 'Hat Trick', { e: 'tophat' });
A('fourtd', 'star', 'Feed Me', 'One player runs or catches 4+ touchdowns in a game', 'Feed Me', { e: 'hotdog' });
A('triplets', 'star', 'The Triplets', 'A 300-yard passer, 100-yard rusher and 100-yard receiver in one game', 'The Triplets');
A('share', 'star', 'Spread the Wealth', 'Your RB, WR and TE all score in the same game', 'Spread the Wealth', { e: 'moneybag', s: 'banknote' });
A('housecall', 'bolt', 'House Call', 'Your defense or return man scores a touchdown', 'House Call', { e: 'house' });
A('sacks3', 'shield', 'Sack Lunch', 'One player gets 3+ sacks in a game', 'Sack Lunch', { e: 'sack' });
A('int2', 'shield', 'Ball Hawk', 'One player gets 2+ interceptions in a game', 'Ball Hawk', { e: 'hawk' });
A('int3', 'shield', 'No Fly Zone', 'One player gets 3+ interceptions in a game', 'No Fly Zone', { s: 'chalk' });
A('tackles', 'shield', 'Everywhere at Once', 'One player makes 15+ tackles in a game', 'Everywhere at Once', { e: 'tornado' });
A('fg5', 'check', 'Automatic', 'Your kicker makes 5+ field goals in a game', 'Automatic');
A('fg55', 'check', 'From Downtown', 'Make a field goal of 55+ yards', 'From Downtown', { s: 'turf' });
A('fg60', 'check', 'Say When', 'Make a field goal of 60+ yards', 'Say When', { e: 'mountain' });
A('defpog', 'shield', 'Defense Travels', 'One of your defenders is player of the game in a win', 'Defense Travels', { e: 'anchor' });
A('picks4', 'slump', 'Wrong Jersey', 'Your QB throws 4+ interceptions in a game', 'Wrong Jersey', { e: 'jersey', bad: true });

section = 'stats';
A('fivek', 'star', '5,000-Yard Club', 'Your QB passes for 5,000 yards in a season', '5,000-Yard Club', { s: 'aurora' });
A('td50', 'star', 'Touchdown Machine', 'Your QB throws 50+ touchdowns in a season', 'Touchdown Machine');
A('rb1500', 'star', 'Workhorse', 'A player runs for 1,500 yards in a season', 'Workhorse', { e: 'weight' });
A('twok', 'star', '2K Club', 'A player runs for 2,000 yards in a season', '2K Club', { e: 'train' });
A('rb20', 'star', 'Goal Line Vulture', 'A player runs for 20+ touchdowns in a season', 'Goal Line Vulture', { s: 'endzone' });
A('wr1500', 'star', 'Always Open', 'A player has 1,500+ receiving yards in a season', 'Always Open');
A('wrtd15', 'star', 'End Zone Regular', 'A player catches 15+ touchdowns in a season', 'End Zone Regular');
A('thousands', 'star', 'Thousand-Yard Duo', 'A 1,000-yard rusher and a 1,000-yard receiver in one season', 'Dynamic Duo');
A('sack17', 'shield', 'Nightmare Fuel', 'A player gets 17+ sacks in a season', 'Nightmare Fuel', { e: 'skull', s: 'haunted' });
A('int8', 'shield', 'Finders Keepers', 'A player gets 8+ interceptions in a season', 'Finders Keepers', { e: 'magnet' });
A('fg35', 'check', 'Leg Day', 'Your kicker makes 35+ field goals in a season', 'Leg Day');
A('pf500', 'flame', 'Point Machine', 'Score 500+ points in a regular season', 'Point Machine', { s: 'bulbs' });
A('pf650', 'flame', 'Pinball', 'Score 650+ points in a regular season', 'Pinball Wizard');
A('pa200', 'shield', 'Lockdown', 'Allow 200 or fewer points in a regular season', 'Lockdown', { e: 'castle', s: 'stealth' });
A('mvp', 'crown', 'MVP', 'One of your players is named MVP', 'MVP', { e: 'star' });
A('opoy', 'crown', 'Offensive Weapon', 'One of your players is Offensive Player of the Year', 'Offensive Weapon');
A('dpoy', 'crown', 'Defensive Mind', 'One of your players is Defensive Player of the Year', 'Defensive Mind', { e: 'clipboard' });
A('sweep', 'crown', 'Trophy Case', 'Your players win MVP, OPOY and DPOY in one season', 'Trophy Hog', { e: 'medal' });
A('allpro', 'star', 'All-Pro Factory', '4 or more of your players make All-Pro', 'All-Pro Factory');
A('allpro6', 'star', 'Everybody Eats', '6 or more of your players make All-Pro', 'Everybody Eats', { e: 'turkey' });

section = 'season';
A('win10', 'check', 'Double Digits', 'Win 10 games in a regular season', 'Double Digits', { e: 'apple' });
A('win13', 'check', 'Contender', 'Win 13 games in a regular season', 'Contender');
A('win15', 'check', 'Juggling Trophies', 'Win 15 games in a regular season', 'Heavy Favorite', { s: 'jersey' });
A('unbeaten', 'check', '17-0', 'Win every regular-season game', '17 and 0', { e: 'flame', s: 'checkered' });
A('perfect', 'trophy', 'Perfect Season', 'Win every game, title included', 'Perfect', { e: 'gem', s: 'diamond' });
A('hotstart', 'flame', 'Hot Start', 'Start a season 8-0', 'Hot Start', { e: 'campfire' });
A('streak10', 'flame', 'On a Roll', 'Win 10 games in a row in one season', 'On a Roll', { e: 'dice' });
A('strongfinish', 'flame', 'Peaking at the Right Time', 'Win your last 6 regular-season games', 'Peaking at the Right Time');
A('slowstart', 'star', 'Relax', 'Make the playoffs after losing your first 2 games', 'R-E-L-A-X', { e: 'sun' });
A('homeperfect', 'shield', 'Fortress', 'Win every home game in a regular season', 'Defend the House', { s: 'crowd' });
A('roadperfect', 'shield', 'Road Kings', 'Win every road game in a regular season', 'King of the Road', { e: 'bus' });
A('divchamp', 'shield', 'Division Champs', 'Win your division', 'Division Champ');
A('divsweep', 'check', 'Division Sweep', 'Win all 6 division games', 'Clean Sweep', { e: 'broom' });
A('topseed', 'check', 'Top Seed', 'Earn the #1 seed and a bye', 'Week Off');
A('sneakin', 'check', 'Through the Back Door', 'Make the playoffs with 9 wins or fewer', 'Snuck In', { e: 'ninja' });
A('cardiac', 'clock', 'Cardiac Kids', 'Win 4 games by 3 points or less in one season', 'Cardiac Kid', { e: 'heart' });
A('freeball', 'clock', 'Free Football', 'Play 3 overtime games in one season', 'Free Football', { e: 'pretzel' });
A('average', 'equal', 'Perfectly Average', 'Finish the regular season with exactly 8 wins', 'Perfectly Average', { e: 'tortoise', s: 'ruled' });
A('winless', 'zero', '0-17', 'Lose every regular-season game', 'Tanking', { e: 'tproll', bad: true });
A('fourwins', 'slump', 'On the Clock', 'Win 4 games or fewer', 'On the Clock', { e: 'hourglass', bad: true });
A('skid', 'slump', 'Free Fall', 'Lose 5 games in a row in one season', 'Free Fall', { bad: true });
A('oneanddone', 'slump', 'One and Done', 'Lose your first playoff game', 'One and Done', { e: 'rose', bad: true });
A('soclose', 'slump', 'So Close', 'Lose the Championship Game', 'Runner-Up', { s: 'silver', bad: true });
A('missed', 'calendar', 'Wait Till Next Year', 'Miss the playoffs', 'Wait Till Next Year', { e: 'cloud', bad: true });

section = 'title';
A('champ', 'trophy', 'Champions', 'Win the Championship Game', 'Champion', { e: 'ring', s: 'confetti' });
A('champ_rookie', 'trophy', 'Rookie Champion', 'Win a title on Rookie', 'Rookie of the Year', { e: 'sprout' });
A('champ_pro', 'trophy', 'Pro Champion', 'Win a title on Pro', 'Certified Pro', { s: 'bronze' });
A('champ_legend', 'trophy', 'Legend Champion', 'Win a title on Legend', 'Living Legend', { e: 'crown', s: 'velvet' });
A('champ_goat', 'crown', 'G.O.A.T. Champion', 'Win a title on G.O.A.T.', 'The G.O.A.T.', { e: 'goat', s: 'gold' });
A('grandslam', 'crown', 'Grand Slam', 'Win a title on every difficulty', 'Grand Slam', { s: 'fireworks' });
A('cinderella', 'star', 'Cinderella', 'Win the title as a wild card (5, 6 or 7 seed)', 'Cinderella Story', { e: 'pumpkin' });
A('underdog', 'star', 'Against All Odds', 'Win the title with a team rated 88 or lower', 'Underdog', { e: 'dog' });
A('titlerout', 'flame', 'No Contest', 'Win the Championship Game by 21 or more', 'No Contest', { e: 'hammer' });
A('titlethriller', 'clock', 'Edge of Your Seat', 'Win the Championship Game by 3 or less', 'Edge of Your Seat');
A('titleot', 'clock', 'One for the Ages', 'Win the Championship Game in overtime', 'One for the Ages', { s: 'holo' });
A('wire', 'flame', 'Wire to Wire', 'Win the Championship Game without ever trailing', 'Front Runner');
A('c283', 'bolt', '28-3', 'Win the Championship Game after trailing by 10 or more', '28 to 3', { s: 'scoreboard' });
A('finalmvp', 'crown', 'Big Game Player', 'Someone other than your QB is Championship Game MVP', 'Big Game Player');
A('b2b', 'trophy', 'Back to Back', 'Win titles in two seasons in a row', 'Back to Back', { e: 'dragon' });
A('threepeat', 'trophy', 'Three-Peat', 'Win titles in three seasons in a row', 'Three-Peat', { s: 'belt' });
A('titles3', 'trophy', 'Handful of Rings', 'Win 3 titles', 'Ring Collector');
A('titles5', 'trophy', 'One for Every Finger', 'Win 5 titles', 'One for Every Finger', { e: 'hand' });
A('titles10', 'trophy', 'Dynasty', 'Win 10 titles', 'Dynasty', { e: 'trophy' });
A('titles25', 'trophy', 'Need a Bigger Case', 'Win 25 titles', 'Need a Bigger Case', { e: 'chest', s: 'hoard' });
A('titlecities', 'trophy', 'Everybody Wants You', 'Win titles for 3 different home cities', 'Gun for Hire', { e: 'briefcase' });
A('coldtitle', 'trophy', 'Built for the Cold', 'Win a title for a cold-weather home city', 'Built for the Cold', { s: 'snow' });
A('warmtitle', 'trophy', 'Fun in the Sun', 'Win a title for a warm-weather home city', 'Fun in the Sun', { s: 'beach' });

section = 'draft';
A('juggernaut', 'bolt', 'Juggernaut', 'Draft a team rated 93 or higher', 'Juggernaut', { e: 'bolt' });
A('super95', 'bolt', 'Super Team', 'Draft a team rated 95 or higher', 'Super Team', { s: 'rainbow' });
A('allstars', 'star', 'No Weak Links', 'Every player you draft is rated 89+', 'No Weak Links');
A('unicorn', 'star', 'Unicorn', 'Draft a player rated 99', 'Unicorn', { e: 'unicorn' });
A('topten', 'star', 'Who\'s Who', 'Draft 4 players ranked in the all-time top 10 at their position', 'Hall of Famer');
A('bargain', 'roster', 'Bargain Bin', 'Draft a team rated 88 or lower', 'Bargain Bin', { s: 'tag' });
A('timetravel', 'respin', 'Time Traveler', 'Draft players from all six decades', 'Time Traveler', { e: 'alien' });
A('oldschool', 'respin', 'Old School', 'Draft 5 or more players from before 1990', 'Old School', { s: 'wood' });
A('modern', 'respin', 'Modern Game', 'Draft 9 or more players from 2000 or later', 'New School');
A('onedecade', 'respin', 'Stuck in the Past', 'Draft 5 or more players from the same decade', 'Stuck in the Past');
A('hometown', 'roster', 'Hometown Crew', 'Draft 3 players from the same franchise', 'Hometown Crew');
A('melting', 'roster', 'Melting Pot', 'Draft 11 players from 11 different franchises', 'Melting Pot', { e: 'palette', s: 'paint' });
A('local', 'roster', 'Local Hero', 'Draft a player from your home city', 'Local Hero', { e: 'map' });
A('oneside', 'roster', 'Conference Pride', 'Draft 8 or more players from the same conference', 'Conference Pride');
A('fullback', 'ball', 'Fullback Dive', 'Draft a fullback', 'Fullback Appreciation Society');
A('priorities', 'check', 'Priorities', 'Draft a kicker rated higher than your QB', 'Kicker First');
A('offense', 'bolt', 'All Gas, No Brakes', 'Draft an offense rated 5+ higher than your defense', 'All Gas, No Brakes', { s: 'camo' });
A('defense', 'shield', 'Defense Wins Championships', 'Draft a defense rated 5+ higher than your offense', 'Defense Wins Championships', { e: 'shield' });
A('blind', 'scout', 'Blind Faith', 'Finish a draft without using a scout', 'Blind Faith', { e: 'glasses' });

section = 'career';
A('seasons5', 'calendar', 'Getting the Hang of It', 'Finish 5 seasons', 'Season Ticket Holder', { e: 'foam' });
A('seasons10', 'calendar', 'Veteran', 'Finish 10 seasons', 'Grizzled Veteran');
A('seasons25', 'calendar', 'Lifer', 'Finish 25 seasons', 'Lifer', { e: 'coffee', s: 'lockers' });
A('seasons50', 'calendar', 'Part of the Furniture', 'Finish 50 seasons', 'Part of the Furniture');
A('seasons100', 'calendar', 'Fourth and Forever', 'Finish 100 seasons', 'Fourth & Forever', { s: 'sunset' });
A('wins50', 'check', 'Fifty Wins', 'Win 50 games, playoffs included', 'Winning Habit', { e: 'ladder' });
A('wins100', 'check', 'Century Mark', 'Win 100 games, playoffs included', 'Century Mark', { e: 'coin' });
A('wins250', 'check', 'Winningest', 'Win 250 games, playoffs included', 'Winningest');
A('wins500', 'check', 'Five Hundred Club', 'Win 500 games, playoffs included', 'Five Hundred Club', { s: 'coins' });
A('points5k', 'flame', '5,000 Points', 'Score 5,000 points across all your seasons', 'Scoring Champ');
A('points20k', 'flame', '20,000 Points', 'Score 20,000 points across all your seasons', 'Scoreboard Operator');
A('drafted50', 'roster', 'Deep Bench', 'Draft 50 different players', 'Talent Scout', { e: 'puzzle' });
A('drafted150', 'roster', 'Knows Everybody', 'Draft 150 different players', 'Knows Everybody');
A('drafted300', 'roster', 'Walking Encyclopedia', 'Draft 300 different players', 'Walking Encyclopedia', { e: 'book' });
A('fr32', 'roster', 'Shopping Around', 'Draft someone from all 32 franchises', 'Shopping Around');
A('oldfriend', 'roster', 'Old Friend', 'Draft the same player in 3 different seasons', 'Loyal to a Fault', { s: 'brocade' });
A('tworings', 'crown', 'Ring Bearer', 'Win 2 titles with the same player', 'Ring Bearer');

section = 'days';
A('sunday', 'calendar', 'Any Given Sunday', 'Win a game on a Sunday', 'Any Given Sunday', { e: 'pizza', s: 'gingham' });
A('monday', 'calendar', 'Monday Night', 'Win a game on a Monday after 6pm', 'Are You Ready?', { e: 'megaphone' });
A('thursday', 'calendar', 'Short Week', 'Win a game on a Thursday after 6pm', 'Short Week');
A('late', 'clock', 'Past Your Bedtime', 'Finish a game between midnight and 5am', 'Night Owl', { e: 'moon' });
A('turkeyday', 'calendar', 'Turkey Day', 'Win a game on Thanksgiving', 'Turkey Day', { s: 'tartan' });
A('xmas', 'calendar', 'Holiday Special', 'Win a game on December 24 or 25', 'On the Nice List', { e: 'tree' });
A('halloween', 'calendar', 'Trick Play', 'Win a game on Halloween', 'Trick Play', { s: 'leaves' });
A('bigsunday', 'calendar', 'The Big One', 'Win a game on the second Sunday of February', 'Halftime Show', { e: 'note' });

section = 'collect';
A('get10', 'medal', 'Rookie Card', 'Earn 10 different achievements', 'Just Drafted');
A('get25', 'medal', 'Starter', 'Earn 25 different achievements', 'Starter');
A('get50', 'medal', 'Captain', 'Earn 50 different achievements', 'Captain', { e: 'partyhat' });
A('get75', 'medal', 'All-Star', 'Earn 75 different achievements', 'All-Star', { e: 'star2' });
A('get100', 'medal', 'First Ballot', 'Earn 100 different achievements', 'First Ballot', { s: 'referee' });
A('get125', 'medal', 'Retired Number', 'Earn 125 different achievements', 'Retired Number', { e: 'statue' });

export const ACH = list;
export const BY_ID = Object.fromEntries(ACH.map((a) => [a.id, a]));

// Milestones: earned once, not counted again. Every other achievement counts how many times you've done it.
const ONCE = new Set(['grandslam', 'b2b', 'threepeat', 'titles3', 'titles5', 'titles10', 'titles25', 'titlecities',
  ...ACH.filter((a) => ['theme', 'career', 'collect'].includes(a.sec)).map((a) => a.id)]);
export const isOnce = (id) => ONCE.has(id);

// The achievements of versions before 1.4: seasons already played were credited with these, so only the rest are
// looked for when an older save is opened.
const V1 = new Set(('comeback rally otwin tie squeaker shutout rout fifty giant collapse blanked airraid ground deep housecall fivek twok mvp '
  + 'sweep allpro perfect unbeaten winless champ champ_rookie champ_pro champ_legend champ_goat cinderella underdog divchamp divsweep '
  + 'topseed soclose missed juggernaut allstars timetravel hometown blind').split(' '));

const COLD = ['BUF', 'GB', 'CHI', 'CLE', 'PIT', 'NE', 'DEN', 'MIN', 'NYG', 'NYJ', 'DET', 'KC'];
const WARM = ['MIA', 'TB', 'JAX', 'LAC', 'LAR', 'ARI', 'LV', 'NO', 'HOU'];

// ------------------------------------------------------------------ checks
/** Achievements from one of your games. `me`/`opp` are the teams (with .r.ovr and .lineup). */
export function gameAch(e, me, opp) {
  const out = [];
  const on = (ok, id) => { if (ok) out.push(id); };
  const W = e.res === 'W', L = e.res === 'L';
  const { us, them } = e;
  const margin = us - them;
  const po = e.round !== undefined && e.round !== null;
  on(W && e.down >= 21, 'comeback');
  on(W && e.round === 3 && e.down >= 10, 'c283');
  on(W && e.down >= 14, 'rally');
  on(W && e.round === 3 && e.down === 0, 'wire');
  on(W && e.ot, 'otwin');
  on(e.res === 'T', 'tie');
  on(W && margin === 1, 'squeaker');
  on(W && margin === 3, 'three');
  on(W && them === 0, 'shutout');
  on(W && margin >= 35, 'rout');
  on(W && margin >= 50, 'rout50');
  on(us >= 50, 'fifty');
  on(us >= 60, 'sixty');
  on(W && us >= 35 && them >= 35, 'shootout');
  on(W && us <= 13, 'ugly');
  on(W && !e.home && e.round !== 3 && margin >= 21, 'roadrout');
  on(W && po && e.ot, 'playoffot');
  on(W && po && e.down >= 14, 'playoffrally');
  on(L && e.up >= 21, 'collapse');
  on(us === 0, 'blanked');
  on(L && e.ot, 'otloss');
  on(L && margin === -1, 'lossby1');
  on(L && margin <= -35, 'crushed');
  // scores
  on(W && us === 21, 'blackjack');
  on(W && us === 42, 'answer');
  on(W && us === 13, 'thirteen');
  on(W && us % 7 === 0 && them % 7 === 0, 'sevens');
  on(W && them >= 10 && us !== them && String(us) === String(them).split('').reverse().join(''), 'mirror');
  on(W && them > 0 && us === them * 2, 'double');
  on([5, 8, 11, 15, 18, 25].includes(us), 'weird');
  // needs both teams
  if (me && opp && me.r && opp.r) {
    on(W && opp.r.ovr - me.r.ovr >= 5, 'giant');
    on(L && me.r.ovr - opp.r.ovr >= 10, 'trap');
  }
  // needs team totals
  if (e.ts && e.tsOpp) {
    on(W && !e.ts.to && e.tsOpp.to >= 3, 'clean');
    on(e.tsOpp.to >= 5, 'takeaways');
    on(e.ts.yds >= 600, 'yards600');
    on(e.tsOpp.yds < 125, 'wall');
    on(e.ts.to >= 5, 'giveaway');
  }
  // needs box scores
  if (me && me.lineup && e.box) {
    const lines = Object.values(me.lineup).filter(Boolean).map((p) => [p, e.box[p.id]]).filter(([, s]) => s);
    const any = (f) => lines.some(([p, s]) => f(s, p));
    const at = (g) => lines.filter(([p]) => p.g === g).map(([, s]) => s);
    const run = (s) => s.rTD + s.recTD;
    const tds = lines.reduce((n, [, s]) => n + run(s) + s.dTD + s.retTD, 0);
    const fgs = lines.reduce((n, [, s]) => n + s.fgm, 0);
    on(W && !tds && fgs > 0 && us - fgs * 3 < 6, 'allkicks');
    const qb = at('QB')[0];
    if (qb) {
      on(qb.pTD >= 5, 'airraid');
      on(qb.pYds >= 400, 'gun400');
      on(qb.pYds >= 500, 'gun500');
      on(qb.pTD >= 4 && !qb.pInt, 'clean4');
      on(qb.pAtt >= 20 && qb.pCmp / qb.pAtt >= 0.9, 'sharp');
      on(qb.rYds >= 50, 'wheels');
      on(qb.pInt >= 4, 'picks4');
      on(qb.pYds >= 300 && any((s, p) => p.g !== 'QB' && s.rYds >= 100) && any((s) => s.recYds >= 100), 'triplets');
    }
    on(any((s) => s.rYds >= 200), 'ground');
    on(any((s) => s.rLong >= 70), 'gone');
    on(any((s) => s.recYds >= 200), 'deep');
    on(any((s) => s.recLong >= 75), 'bomb');
    on(at('TE').some((s) => s.recYds >= 100), 'bigtarget');
    on(any((s) => run(s) >= 3), 'hattrick');
    on(any((s) => run(s) >= 4), 'fourtd');
    on(['RB', 'WR', 'TE'].every((g) => at(g).some((s) => run(s) > 0)), 'share');
    on(['RB', 'WR', 'TE'].every((g) => at(g).some((s) => Math.max(s.rLong || 0, s.recLong || 0) >= 50)), 't_comic');
    on(any((s) => s.dTD > 0 || s.retTD > 0), 'housecall');
    on(any((s) => s.sck >= 3), 'sacks3');
    on(any((s) => s.dInt >= 2), 'int2');
    on(any((s) => s.dInt >= 3), 'int3');
    on(any((s) => s.tkl >= 15), 'tackles');
    on(any((s) => s.fgm >= 5), 'fg5');
    on(any((s) => s.fgLong >= 55), 'fg55');
    on(any((s) => s.fgLong >= 60), 'fg60');
    on(W && e.pog && e.pog.team === 0 && DEF_GROUPS.includes(e.pog.g), 'defpog');
  }
  return out;
}

/** Achievements for when a game was played (your phone's clock), checked as the game ends. */
export function dayAch(e, now = new Date()) {
  const out = [];
  const day = now.getDay(), hour = now.getHours(), date = now.getDate(), month = now.getMonth() + 1;
  if (hour < 5) out.push('late');
  if (e.res !== 'W') return out;
  if (day === 0) out.push('sunday');
  if (day === 1 && hour >= 18) out.push('monday');
  if (day === 4 && hour >= 18) out.push('thursday');
  if (month === 11 && day === 4 && date >= 22 && date <= 28) out.push('turkeyday');
  if (month === 12 && (date === 24 || date === 25)) out.push('xmas');
  if (month === 10 && date === 31) out.push('halloween');
  if (month === 2 && day === 0 && date >= 8 && date <= 14) out.push('bigsunday');
  return out;
}

/** Game achievements that can be read from a saved season's game list (no box scores or lead swings). */
function summaryGameAch(g) {
  return gameAch({ ...g, down: undefined, up: undefined, box: null, ts: null }, null, null);
}

/** The longest run of a result ('W' or 'L') in a list of games. */
function longest(games, res) {
  let n = 0, best = 0;
  for (const g of games) { n = g.res === res ? n + 1 : 0; best = Math.max(best, n); }
  return best;
}

/** Achievements from a finished season summary (see recap.buildSummary). */
export function seasonAch(s) {
  const out = [];
  const on = (ok, id) => { if (ok) out.push(id); };
  const champ = s.finish === 'champion';
  const games = s.games || [];
  const reg = games.filter((g) => g.round === undefined || g.round === null);
  const w = s.rec.w, l = s.rec.l;
  const all = (list, res) => list.length > 0 && list.every((g) => g.res === res);
  on(s.perfect, 'perfect');
  on(w === 17, 'unbeaten');
  on(l === 17, 'winless');
  on(w >= 10, 'win10');
  on(w >= 13, 'win13');
  on(w >= 15, 'win15');
  on(w === 8, 'average');
  on(w <= 4, 'fourwins');
  on(s.divWin, 'divchamp');
  on(s.divRec && s.divRec.w === 6, 'divsweep');
  on(s.seed === 1, 'topseed');
  on(s.seed && w <= 9, 'sneakin');
  on(s.finish === 'r3', 'soclose');
  on(s.finish === 'missed', 'missed');
  on(/^r\d$/.test(s.finish || '') && !s.playoffWins, 'oneanddone');
  if (reg.length >= 16) {
    on(all(reg.slice(0, 8), 'W'), 'hotstart');
    on(all(reg.slice(-6), 'W'), 'strongfinish');
    on(all(reg.slice(0, 2), 'L') && s.finish !== 'missed', 'slowstart');
    on(all(reg.filter((g) => g.home), 'W'), 'homeperfect');
    on(all(reg.filter((g) => !g.home), 'W'), 'roadperfect');
  }
  on(longest(games, 'W') >= 10, 'streak10');
  on(longest(games, 'L') >= 5, 'skid');
  on(games.filter((g) => g.res === 'W' && g.us - g.them <= 3).length >= 4, 'cardiac');
  on(games.filter((g) => g.ot).length >= 3, 'freeball');
  if (champ) {
    out.push('champ', 'champ_' + (s.difficulty || 'pro'));
    on(s.seed >= 5, 'cinderella');
    on(s.ovr <= 88, 'underdog');
    const f = games.find((g) => g.round === 3);
    if (f) {
      on(f.us - f.them >= 21, 'titlerout');
      on(f.us - f.them <= 3, 'titlethriller');
      on(f.ot, 'titleot');
    }
    on(COLD.includes(s.city), 'coldtitle');
    on(WARM.includes(s.city), 'warmtitle');
  }
  // player totals
  const st = Object.values(s.stats || {}).filter(Boolean);
  const any = (f) => st.some(f);
  const qb = s.roster.find((p) => p.g === 'QB');
  const qs = qb && s.stats && s.stats[qb.id];
  if (qs) {
    on(qs.pYds >= 5000, 'fivek');
    on(qs.pTD >= 50, 'td50');
  }
  on(any((x) => x.rYds >= 1500), 'rb1500');
  on(any((x) => x.rYds >= 2000), 'twok');
  on(any((x) => x.rTD >= 20), 'rb20');
  on(any((x) => x.recYds >= 1500), 'wr1500');
  on(any((x) => x.recTD >= 15), 'wrtd15');
  on(any((x) => x.rYds >= 1000) && any((x) => x.recYds >= 1000), 'thousands');
  on(any((x) => x.sck >= 17), 'sack17');
  on(any((x) => x.dInt >= 8), 'int8');
  on(any((x) => x.fgm >= 35), 'fg35');
  if (reg.length >= 16) {
    on(s.pf >= 500, 'pf500');
    on(s.pf >= 650, 'pf650');
    on(s.pa <= 200, 'pa200');
  }
  const aw = s.awards || {};
  const mine = (a) => !!(a && a.mine);
  on(mine(aw.mvp), 'mvp');
  on(mine(aw.opoy), 'opoy');
  on(mine(aw.dpoy), 'dpoy');
  on(mine(aw.finalMvp) && aw.finalMvp.g !== 'QB', 'finalmvp');
  on(mine(aw.mvp) && mine(aw.opoy) && mine(aw.dpoy), 'sweep');
  on((s.allPro || []).length >= 4, 'allpro');
  on((s.allPro || []).length >= 6, 'allpro6');
  return out;
}

/**
 * Achievements from a completed draft: `slots` is the roster by spot, `scoutsLeft` how many scouts went unused out of
 * the `scoutsGiven` the level gave (a level with none can't earn Blind Faith), `city` your home city.
 */
export function draftAch(slots, scoutsLeft, scoutsGiven = 3, city = null) {
  const out = [];
  const on = (ok, id) => { if (ok) out.push(id); };
  if (SLOTS.some((s) => !slots[s])) return out;
  const ps = Object.values(slots).filter(Boolean);
  const ovr = lineupOvr(slots);
  const r = teamRatings(slots);
  on(ovr >= 93, 'juggernaut');
  on(ovr >= 95, 'super95');
  on(ovr <= 88, 'bargain');
  on(ps.every((p) => p.ovr >= 89), 'allstars');
  on(ps.some((p) => p.ovr >= 99), 'unicorn');
  on(ps.filter((p) => { const k = rankOf(p); return k && k.rank <= 10; }).length >= 4, 'topten');
  const dec = ps.map((p) => +String(p.from).slice(-4));
  const fr = ps.map((p) => String(p.from).slice(0, -4).trim());
  const most = (list) => { const c = {}; for (const x of list) c[x] = (c[x] || 0) + 1; return Math.max(...Object.values(c)); };
  on(new Set(dec).size >= 6, 'timetravel');
  on(dec.filter((d) => d < 1990).length >= 5, 'oldschool');
  on(dec.filter((d) => d >= 2000).length >= 9, 'modern');
  on(most(dec) >= 5, 'onedecade');
  on(most(fr) >= 3, 'hometown');
  on(new Set(fr).size >= 11, 'melting');
  on(city && fr.includes(city), 'local');
  on(most(fr.map((f) => (FRANCHISES[f] ? FRANCHISES[f].conf : f))) >= 8, 'oneside');
  on(ps.some((p) => p.sub === 'FB'), 'fullback');
  on(slots.ST.ovr > slots.QB.ovr, 'priorities');
  on(r.off - r.def >= 5, 'offense');
  on(r.def - r.off >= 5, 'defense');
  on(scoutsLeft !== undefined && scoutsGiven > 0 && scoutsLeft >= scoutsGiven, 'blind');
  return out;
}

/** The roster of a saved season by spot, for draftAch. */
const bySlot = (roster) => Object.fromEntries(roster.map((p) => [p.g, p]));

/** Milestones reached over every season you've finished. */
export function careerAch(history, meta) {
  const out = [];
  const on = (ok, id) => { if (ok) out.push(id); };
  const n = history.length;
  for (const k of [5, 10, 25, 50, 100]) on(n >= k, 'seasons' + k);
  const wins = history.reduce((a, s) => a + s.rec.w + (s.playoffWins || 0), 0);
  for (const k of [50, 100, 250, 500]) on(wins >= k, 'wins' + k);
  const pts = history.reduce((a, s) => a + (s.pf || 0), 0);
  on(pts >= 5000, 'points5k');
  on(pts >= 20000, 'points20k');
  const drafted = Object.values(meta.drafted || {});
  for (const k of [50, 150, 300]) on(drafted.length >= k, 'drafted' + k);
  on(drafted.some((x) => x >= 3), 'oldfriend');
  on(Object.values(meta.rings || {}).some((x) => x >= 2), 'tworings');
  on(new Set(history.flatMap((s) => s.roster.map((p) => String(p.from).slice(0, -4).trim()))).size >= 32, 'fr32');
  const titles = history.filter((s) => s.finish === 'champion');
  for (const k of [3, 5, 10, 25]) on(titles.length >= k, 'titles' + k);
  on(new Set(titles.map((s) => s.difficulty)).size >= 4, 'grandslam');
  on(new Set(titles.map((s) => s.city).filter(Boolean)).size >= 3, 'titlecities');
  let run = 0, best = 0;
  for (const s of history) { run = s.finish === 'champion' ? run + 1 : 0; best = Math.max(best, run); }
  on(best >= 2, 'b2b');
  on(best >= 3, 'threepeat');
  return out;
}

// ------------------------------------------------------------------ themes
const RANKED = new Map(); // player card -> is it in the all-time top 10 at its position
function topTen(p) {
  const k = `${p.pid}|${p.from}|${p.g}`;
  if (!RANKED.has(k)) { const r = rankOf(p); RANKED.set(k, !!r && r.rank <= 10); }
  return RANKED.get(k);
}
const decadeOf = (p) => +String(p.from).slice(-4);
const teamOf = (p) => String(p.from).slice(0, -4).trim();

/** The most games in a row without a turnover (`nt`) in one season. */
function cleanRun(games) {
  let n = 0, best = 0;
  for (const g of games) { n = g.nt ? n + 1 : 0; best = Math.max(best, n); }
  return best;
}

/**
 * How far along each theme's task is: { theme: times done }. Worked out from the seasons you've finished and the one
 * under way (`log`), plus two running tallies (`tally`: games watched live, Sundays you won on).
 */
export function themeCounts(history, log = [], tally = {}) {
  const games = [...history.flatMap((s) => s.games || []), ...log.map(gameMarks)];
  const wins = games.filter((g) => g.res === 'W');
  const titles = history.filter((s) => s.finish === 'champion');
  const skid = (s) => longest((s.games || []).filter((g) => g.round === undefined || g.round === null), 'L');
  return {
    snow: wins.filter((g) => g.round !== undefined && g.round !== null && g.us <= 17 && g.them <= 17).length,
    groovy: titles.filter((s) => s.roster.filter((p) => decadeOf(p) === 1970).length >= 3).length,
    tailgate: (tally.sundays || []).length,
    waxpack: new Set(history.flatMap((s) => s.roster.filter(topTen).map((p) => p.pid))).size,
    pocket: tally.live || 0,
    retropc: Math.max(cleanRun(log.map(gameMarks)), ...history.map((s) => cleanRun(s.games || []))),
    varsity: titles.filter((s) => s.city && s.roster.some((p) => teamOf(p) === s.city)).length,
    leather: wins.filter((g) => g.np).length,
    chalk: titles.filter((s) => s.difficulty === 'legend' && s.unaided).length,
    synthwave: titles.filter((s) => s.difficulty !== 'rookie' && s.ahead).length,
    haunted: titles.filter((s) => skid(s) >= 2).length,
    arcade: games.filter((g) => g.us >= 50).length,
    jumbotron: new Set(wins.map((g) => `${g.us}-${g.them}`)).size,
    gold: titles.filter((s) => s.difficulty === 'goat').length,
  };
}

/** Your progress on every theme's task: { theme: { have, need } }. */
export function themeProgress() {
  const run = store.run;
  // the season under way counts too, until it's in the history
  const log = run && run.league && !store.history.some((s) => s.id === run.id) ? run.league.log : [];
  const c = themeCounts(store.history, log, store.meta.tally);
  return Object.fromEntries(ACH.filter((a) => a.theme).map((a) => {
    const have = timesEarned(a.id) ? a.need : Math.min(a.need, c[a.theme] || 0);
    return [a.theme, { have, need: a.need }];
  }));
}

/** The theme achievements reached so far. */
function themeAch() {
  const p = themeProgress();
  return ACH.filter((a) => a.theme && p[a.theme].have >= a.need).map((a) => a.id);
}

/** Count a game watched live to the end; returns what it earned. */
export function watchedLive() {
  const t = (store.meta.tally ||= {});
  t.live = (t.live || 0) + 1;
  store.saveMeta();
  return grant(themeAch());
}

const dayKey = (d) => `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;

// ------------------------------------------------------------------ counting
function counts() {
  return (store.meta.ach ||= {});
}

/** How many different achievements earned, for the Collecting ones. */
function collectAch() {
  const c = counts();
  const n = ACH.filter((a) => c[a.id] && a.sec !== 'collect').length;
  return [10, 25, 50, 75, 100, 125].filter((k) => n >= k).map((k) => 'get' + k);
}

/** Add to the counts (milestones only once); returns the ids that counted. */
function credit(ids) {
  const c = counts();
  const got = [];
  const add = (id) => {
    if (!BY_ID[id] || (ONCE.has(id) && c[id])) return;
    c[id] = (c[id] || 0) + 1;
    got.push(id);
  };
  ids.forEach(add);
  if (got.length) collectAch().forEach(add);
  return got;
}

/** Count earned achievements; returns the ids that counted (for the "unlocked" banner). */
export function grant(ids) {
  const fresh = new Set(ids.filter((id) => !timesEarned(id)));
  const got = credit(ids);
  if (!got.length) return got;
  for (const id of got) if (ONCE.has(id)) fresh.add(id);
  store.meta.achNew = [...new Set([...(store.meta.achNew || []), ...got])];
  // titles, emblems and backgrounds unlocked for the first time, marked New in the card editor until seen
  store.meta.cardNew = [...new Set([...(store.meta.cardNew || []), ...fresh])];
  newThemes(fresh);
  store.saveMeta();
  return got;
}

/** Themes just unlocked, marked New in the theme picker until it's opened. */
function newThemes(ids) {
  const t = [...ids].map((id) => BY_ID[id].theme).filter(Boolean);
  if (t.length) store.meta.themeNew = [...new Set([...(store.meta.themeNew || []), ...t])];
}

/** Milestones and themes reached so far that haven't been credited yet: call after a season is saved. */
export function grantCareer() {
  return grant([...careerAch(store.history, store.meta), ...themeAch()]);
}

export function timesEarned(id) {
  return counts()[id] || 0;
}

export function progress() {
  const c = counts();
  const earned = ACH.filter((a) => c[a.id]).length;
  const total = ACH.reduce((n, a) => n + (c[a.id] || 0), 0);
  return { earned, of: ACH.length, total };
}

/**
 * Credit any of your games in the current season that haven't been checked yet (each entry is marked,
 * so a game is never counted twice). Returns the newly earned ids.
 */
export function scanGames(league) {
  if (!league) return [];
  const me = league.teams[0];
  const got = [];
  for (const e of league.log) {
    if (e.ach) continue;
    const now = new Date();
    e.ach = [...gameAch(e, me, league.teams[e.opp]), ...dayAch(e, now)];
    got.push(...e.ach);
    if (e.res === 'W' && now.getDay() === 0) {
      const t = (store.meta.tally ||= {});
      if (!(t.sundays ||= []).includes(dayKey(now))) { t.sundays.push(dayKey(now)); store.saveMeta(); }
    }
  }
  return grant([...got, ...themeAch()]);
}

/** Draft achievements for the current run (once). */
export function scanDraft(run) {
  if (!run || run.achDraft || !run.draft) return [];
  run.achDraft = true;
  const d = run.draft;
  // a dev-mode draft saw every rating, so it doesn't count as drafting blind
  return grant(draftAch(d.slots, d.dev ? undefined : d.scouts, d.scoutsMax ?? 3, run.city || store.meta.city));
}

/**
 * One-time credit for what was played before the achievements existed: everything for a save from before there were
 * any (achV unset), or just the ones added in 1.4 for a save that already counted the first forty (achV 1). Themes
 * (1.5, achV 3) are credited from every season in the history.
 */
export function migrate() {
  const m = store.meta;
  const from = m.achV || 0;
  if (from >= 3) return;
  if (from === 2) {
    const got = credit(themeAch());
    if (got.length) {
      m.achNew = [...new Set([...(m.achNew || []), ...got])];
      newThemes(got);
    }
    m.achV = 3;
    store.saveMeta();
    return;
  }
  const run = store.run;
  const league = run && run.league;
  const before = new Set(ACH.filter((a) => timesEarned(a.id)).map((a) => a.id));
  const add = (ids) => credit(from ? ids.filter((id) => !V1.has(id)) : ids);
  const live = (e) => gameAch(e, league.teams[0], league.teams[e.opp]);
  for (const s of store.history) {
    add(seasonAch(s));
    // the season still open on its recap has full box scores
    if (run && run.saved && league && run.id === s.id) for (const e of league.log) { add(live(e)); e.ach ||= []; }
    else for (const g of s.games || []) add(summaryGameAch(g));
    if (s.roster) add(draftAch(bySlot(s.roster), undefined, 3, s.city));
  }
  if (run && run.saved) run.achDraft = true;
  else if (run && from) {
    // a season in progress: what has been counted already gets the new ones; the rest is scanned as usual
    if (league) for (const e of league.log) if (e.ach) add(live(e));
    if (run.achDraft && run.draft) add(draftAch(run.draft.slots, undefined, 3, run.city || m.city));
  }
  if (run) store.saveRun();
  credit([...careerAch(store.history, m), ...themeAch()]);
  const fresh = ACH.filter((a) => timesEarned(a.id) && !before.has(a.id)).map((a) => a.id);
  if (from && fresh.length) m.achNew = [...new Set([...(m.achNew || []), ...fresh])];
  newThemes(fresh);
  m.achV = 3;
  store.saveMeta();
}
