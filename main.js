// main.js

if (typeof L === 'undefined') {
    console.error("Leaflet not loaded.");
}

// Initialize map
const map = L.map('map', {
    center: [-0.1, 36.5],
    zoom: 7
});

// Base layers
const osm = L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
    maxZoom: 19
});

const esri = L.tileLayer(
    'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
    {
        attribution: 'Tiles &copy; Esri — Source: Esri, i-cubed, USDA, USGS, AEX, GeoEye, Getmapping, Aerogrid, IGN, IGP, UPR-EGP, and the GIS User Community',
        maxZoom: 19
    }
);

const baseMaps = {
    "OpenStreetMap": osm,
    "Satellite (Esri)": esri
};

osm.addTo(map);

// Month data
const monthBreaks = {
    Jan: [23, 45, 67, 88, 110],
    Feb: [10, 18, 27, 35, 43],
    Mar: [87, 124, 161, 199, 236],
    Apr: [136, 202, 269, 335, 401],
    May: [118, 217, 317, 417, 516],
    Jun: [39, 78, 116, 154, 193],
    Jul: [68, 134, 200, 266, 332],
    Aug: [39, 76, 113, 150, 186],
    Sep: [34, 66, 98, 130, 162],
    Oct: [74, 128, 183, 238, 293],
    Nov: [26, 46, 66, 86, 106],
    Dec: [42, 80, 117, 152, 190]
};

const colors = ['#fef0d9', '#fdcc8a', '#fc8d59', '#e34a33', '#b30000'];

function getColor(month, value) {
    if (value == null) return '#cccccc';
    const breaks = monthBreaks[month];
    for (let i = 0; i < breaks.length; i++) {
        if (value <= breaks[i]) return colors[i];
    }
    return colors[colors.length - 1];
}

function getStyle(month) {
    return function(feature) {
        return {
            fillColor: getColor(month, feature.properties?._mean),
            color: 'black',
            weight: 0.6,
            opacity: 1,
            fillOpacity: 0.7
        };
    };
}

function bindPopup(month) {
    return function(feature, layer) {
        const p = feature.properties || {};
        layer.bindPopup(`
            <b>${p.adm1_name || 'County'}</b><br>
            ${month} mean: ${Number(p._mean ?? 0).toFixed(1)} mm<br>
            min: ${Number(p._min ?? 0).toFixed(1)} mm<br>
            max: ${Number(p._max ?? 0).toFixed(1)} mm
        `);
    };
}

// Legend
const legend = L.control({position: 'bottomright'});

legend.onAdd = function() {
    const div = L.DomUtil.create('div', 'legend');
    div.innerHTML = '<h4>Loading...</h4>';
    return div;
};

legend.update = function(month) {
    if (!monthBreaks[month]) return;
    let html = `<h4>${month} Rainfall (mm)</h4>`;
    let from = 0;
    const brks = monthBreaks[month];
    for (let i = 0; i < brks.length; i++) {
        html += `<i style="background:${colors[i]}"></i> ${from} – ${brks[i]}<br>`;
        from = brks[i] + 1;
    }
    html += `<i style="background:${colors[4]}"></i> > ${brks[brks.length-1]}`;
    legend.getContainer().innerHTML = html;
};

legend.addTo(map);

// Layer storage
const monthLayers = {};

// =============================================
// Load layers — and add control AFTER loading
// =============================================
const promises = [];

Object.keys(monthBreaks).forEach(month => {
    const url = `data/${month}_Ke.geojson`;

    const promise = fetch(url)
        .then(res => {
            if (!res.ok) throw new Error(`HTTP ${res.status}`);
            return res.json();
        })
        .then(data => {
            console.log(`${month} loaded (${data.features?.length || '?'} features)`);

            const layer = L.geoJSON(data, {
                style: getStyle(month),
                onEachFeature: bindPopup(month)
            });

            monthLayers[month] = layer;

            if (month === 'Dec') {
                layer.addTo(map);
                legend.update('Dec');
            }

            layer.on('add', () => legend.update(month));
        })
        .catch(err => {
            console.warn(`${month} failed: ${err.message}`);
        });

    promises.push(promise);
});

// Add layer control ONLY after all fetches have finished (or failed)
Promise.allSettled(promises).then(() => {
    console.log("All loading attempts finished. Adding layer control...");

    L.control.layers(baseMaps, monthLayers, {
        collapsed: false,
        position: 'topright'
    }).addTo(map);

    console.log(`Layer control added with ${Object.keys(monthLayers).length} overlay layers`);

    // Final check
    setTimeout(() => {
        console.log("Final count of layers in control:", Object.keys(monthLayers).length);
    }, 1000);
});

// Refresh map size
setTimeout(() => map.invalidateSize(), 500);