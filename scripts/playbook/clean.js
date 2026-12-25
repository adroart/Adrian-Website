const J=DATA.journeys[0];
function draw(){renderWalk($('#main'),J)}
step=location.hash.startsWith('#walk-')?location.hash.slice(6):J.steps[0].id;draw();
