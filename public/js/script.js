const socket = io({
    reconnection: true,
    reconnectionAttempts: 5,
    reconnectionDelay: 1000
});

let isFirstLocation = true;

// Initialize map with better defaults
const map = L.map('map', {
    preferCanvas: true,  // Better performance with many markers
    zoomControl: true,
    maxZoom: 19,
    minZoom: 3
}).setView([20.5937, 78.9629], 5);  // Default to center of India

// Add OpenStreetMap tiles with better performance settings
L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
    maxZoom: 19,
    reuseTiles: true,
    updateWhenIdle: false,
    updateWhenZooming: false
}).addTo(map);

// Custom marker icon
const defaultIcon = L.icon({
    iconUrl: 'https://unptntqporrtxppxqjwx.supabase.co/storage/v1/object/public/mapmarker/marker-icon-2x.png',
    iconSize: [25, 41],
    iconAnchor: [12, 41],
    popupAnchor: [1, -34],
    shadowUrl: 'https://unptntqporrtxppxqjwx.supabase.co/storage/v1/object/public/mapmarker/marker-shadow.png',
    shadowSize: [41, 41]
});

const markers = {};
let watchId = null;

// Function to update and send location
function updateAndSendLocation() {
    if (!navigator.geolocation) {
        console.error('Geolocation is not supported by your browser');
        return;
    }

    // Clear any existing watcher
    if (watchId !== null) {
        navigator.geolocation.clearWatch(watchId);
    }

    // Watch position for continuous updates
    watchId = navigator.geolocation.watchPosition(
        (position) => {
            const { latitude, longitude } = position.coords;
            socket.emit('send-location', { latitude, longitude });
            
            // Only update view for the first location
            if (isFirstLocation) {
                map.setView([latitude, longitude], 16, {
                    animate: true,
                    duration: 1
                });
                isFirstLocation = false;
            }
        },
        (error) => {
            console.error('Error getting location:', error);
        },
        {
            enableHighAccuracy: true,
            maximumAge: 10000,  // 10 seconds
            timeout: 15000     // 15 seconds
        }
    );
}

// Start watching position
updateAndSendLocation();

// Handle incoming location updates
socket.on('location', (data) => {
    const { id, latitude, longitude } = data;
    
    // Update or create marker
    if (markers[id]) {
        markers[id].setLatLng([latitude, longitude]);
    } else {
        markers[id] = L.marker([latitude, longitude], {
            icon: defaultIcon,
            title: `User ${id.substring(0, 6)}`,
            riseOnHover: true
        }).addTo(map);
        
        markers[id].bindPopup(`User: ${id.substring(0, 6)}`);
        
        // Auto-pan to the current user's marker
        if (id === socket.id) {
            map.setView([latitude, longitude], 16, {
                animate: true,
                duration: 1
            });
        }
    }
});

// Handle user disconnection
socket.on('user-disconnected', (id) => {
    if (markers[id]) {
        map.removeLayer(markers[id]);
        delete markers[id];
    }
});

// Handle window resize
let resizeTimer;
window.addEventListener('resize', () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => {
        map.invalidateSize();
    }, 250);
});

// Add a class to the body when the page loads
document.addEventListener('DOMContentLoaded', () => {
    document.body.classList.add('loaded');
});