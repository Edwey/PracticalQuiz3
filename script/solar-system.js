// script/solar-system.js

// Global state for our UI Slider
window.SolarSystem = {
    speed: 1.0
};

// 1. MASTER CONTROLLER (Hover & Click to Stop)
AFRAME.registerComponent('solar-system-controller', {
    init: function () {
        this.lockedPlanet = null; // Keeps track of the currently stopped planet
        
        this.uiTitle = document.querySelector('#ui-title');
        this.uiDesc = document.querySelector('#ui-desc');

        // Helper to update the HUD text safely
        const setHUD = (title, desc) => {
            if(this.uiTitle) this.uiTitle.setAttribute('text', 'value', title);
            if(this.uiDesc) this.uiDesc.setAttribute('text', 'value', desc);
        };

        // Helper to pause/resume a planet and its orbit
        const togglePlanet = (planetEl, isStopped) => {
            if (!planetEl) return;
            // Stop the planet's own rotation
            if (planetEl.components['self-rotate']) {
                planetEl.components['self-rotate'].isStopped = isStopped;
            }
            // Stop the planet's orbit (which is attached to its parent entity)
            if (planetEl.parentElement && planetEl.parentElement.components['orbit']) {
                planetEl.parentElement.components['orbit'].isStopped = isStopped;
            }
        };

        // MOUSE HOVER: Show Info
        this.el.addEventListener('mouseenter', (e) => {
            if (e.target.components['planet-info']) {
                document.body.style.cursor = 'pointer';
                // Only update HUD if we aren't currently inspecting a stopped planet
                if (!this.lockedPlanet) {
                    const info = e.target.components['planet-info'].data;
                    setHUD(info.name, info.desc + '\n\n[Click to stop & inspect]');
                }
            }
        }, true);

        // MOUSE LEAVE: Hide Info
        this.el.addEventListener('mouseleave', (e) => {
            if (e.target.components['planet-info']) {
                document.body.style.cursor = 'default';
                // Revert HUD if we aren't currently inspecting a stopped planet
                if (!this.lockedPlanet) {
                    setHUD('Solar System Explorer', 'Hover over any planet to view its data.\nClick a planet to stop its orbit.');
                }
            }
        }, true);

        // MOUSE CLICK: Stop Planet or Resume
        this.el.addEventListener('click', (e) => {
            if (e.target.components['planet-info']) {
                
                // If we already have a stopped planet, resume it first
                if (this.lockedPlanet) {
                    togglePlanet(this.lockedPlanet, false);
                }
                
                // Lock and STOP the newly clicked planet
                this.lockedPlanet = e.target;
                togglePlanet(this.lockedPlanet, true);

                // Update HUD
                const info = this.lockedPlanet.components['planet-info'].data;
                setHUD('Inspecting: ' + info.name, info.desc + '\n\n[Click space to resume orbit]');
                
            } else if (e.target.id === 'stars-outer' || e.target.id === 'stars-inner' || e.target.id === 'background-sky') {
                
                // Clicked the sky -> Resume the stopped planet
                if (this.lockedPlanet) {
                    togglePlanet(this.lockedPlanet, false);
                    this.lockedPlanet = null; 
                    setHUD('Solar System Explorer', 'Hover over any planet to view its data.\nClick a planet to stop its orbit.');
                }
            }
        });
    }
    // No tick function! Camera tracking is completely removed.
});

// 2. HUD CONTROLLER (Moves the UI after 5 seconds safely)
AFRAME.registerComponent('hud-controller', {
    init: function () {
        setTimeout(() => {
            // Animate position to the bottom right of the camera view (kept within safe screen bounds)
            this.el.setAttribute('animation__pos', {
                property: 'position',
                to: '0.65 -0.4 -1.5',
                dur: 2000,
                easing: 'easeInOutCubic'
            });
            // Scale it down slightly
            this.el.setAttribute('animation__scale', {
                property: 'scale',
                to: '0.6 0.6 0.6',
                dur: 2000,
                easing: 'easeInOutCubic'
            });
        }, 5000); // 5 seconds
    }
});

// 3. ORBIT BEHAVIOR
// Real orbital periods relative to Earth (Earth = 1 year)
// Mercury: 0.24, Venus: 0.62, Earth: 1, Mars: 1.88, Jupiter: 11.86, Saturn: 29.46, Uranus: 84, Neptune: 165
AFRAME.registerComponent('orbit', {
    schema: {
        semiMajorAxis: { type: 'number', default: 10 },
        eccentricity: { type: 'number', default: 0 },
        period: { type: 'number', default: 10 },
        startAngle: { type: 'number', default: 0 }
    },
    init: function () {
        this.angle = this.data.startAngle;
        this.initialY = this.el.object3D.position.y;
        this.isStopped = false; // Allow planet to be frozen
    },
    tick: function (time, timeDelta) {
        if (this.isStopped) return; // Freeze math if inspected

        const scaledDelta = timeDelta * window.SolarSystem.speed;
        const period = this.data.period === 0 ? 0.001 : this.data.period;
        const speed = (2 * Math.PI) / period;
        this.angle += (speed * scaledDelta) / 1000;

        const a = this.data.semiMajorAxis;
        const e = this.data.eccentricity;
        const b = a * Math.sqrt(1 - e * e);

        const x = a * (Math.cos(this.angle) - e);
        const z = b * Math.sin(this.angle);

        this.el.object3D.position.set(x, this.initialY, z);
    }
});

// 4. SELF-ROTATE BEHAVIOR
// Real rotation periods relative to Earth (Earth = 24h = 1 day)
// Mercury: 59d (0.017), Venus: 243d (0.004), Earth: 1d (1), Mars: 1.03d (0.97)
// Jupiter: 0.41d (2.44), Saturn: 0.45d (2.22), Uranus: 0.71d (1.41), Neptune: 0.67d (1.49)
// Sun: ~25d equator (0.04)
AFRAME.registerComponent('self-rotate', {
    schema: { speed: { type: 'number', default: 1 } },
    init: function() {
        this.isStopped = false; // Allow rotation to be frozen
    },
    tick: function (time, timeDelta) {
        if (this.isStopped) return; // Freeze math if inspected

        const scaledDelta = timeDelta * window.SolarSystem.speed;
        this.el.object3D.rotation.y += (this.data.speed * scaledDelta) / 1000;
    }
});

// 5. ORBIT RING GENERATOR
AFRAME.registerComponent('orbit-ring', {
    schema: {
        semiMajorAxis: { type: 'number', default: 10 },
        eccentricity: { type: 'number', default: 0 },
        color: { type: 'color', default: '#ffffff' },
        opacity: { type: 'number', default: 0.15 }
    },
    init: function () {
        const a = this.data.semiMajorAxis;
        const e = this.data.eccentricity;
        const b = a * Math.sqrt(1 - e * e);

        this.el.setAttribute('geometry', {
            primitive: 'torus', radius: a, radiusTubular: 0.03, segmentsRadial: 8, segmentsTubular: 128
        });
        this.el.setAttribute('material', {
            color: this.data.color, transparent: true, opacity: this.data.opacity, shader: 'flat'
        });
        
        this.el.setAttribute('rotation', '90 0 0');
        this.el.object3D.scale.set(1, b / a, 1); 
        this.el.object3D.position.set(-a * e, 0, 0); 
    }
});

// 6. CUSTOM SATURN RINGS
AFRAME.registerComponent('saturn-rings', {
    schema: {
        innerRadius: { type: 'number', default: 1.2 },
        outerRadius: { type: 'number', default: 2.2 }
    },
    init: function () {
        const innerRadius = this.data.innerRadius;
        const outerRadius = this.data.outerRadius;
        const geometry = new THREE.RingGeometry(innerRadius, outerRadius, 128);
        
        const pos = geometry.attributes.position;
        const uv = geometry.attributes.uv;
        const v3 = new THREE.Vector3();
        const span = outerRadius - innerRadius;
        
        for (let i = 0; i < pos.count; i++) {
            v3.fromBufferAttribute(pos, i);
            const r = Math.hypot(v3.x, v3.y);
            uv.setXY(i, (r - innerRadius) / span, 0.5);
        }
        
        const img = document.getElementById('saturn-ring-alpha');
        let material;
        if (img && img.complete && img.naturalWidth > 0) {
            const tex = new THREE.Texture(img);
            tex.needsUpdate = true;
            material = new THREE.MeshBasicMaterial({ map: tex, side: THREE.DoubleSide, transparent: true, opacity: 0.90, depthWrite: false });
        } else {
            material = new THREE.MeshBasicMaterial({ color: 0xc9b47a, side: THREE.DoubleSide, transparent: true, opacity: 0.78, depthWrite: false });
        }
        
        const ring = new THREE.Mesh(geometry, material);
        ring.rotation.x = Math.PI / 2;  
        ring.renderOrder = 1;           
        this.el.object3D.add(ring);     
    }
});

// 7. PLANET INFO DATA TAG
AFRAME.registerComponent('planet-info', {
    schema: {
        name: { type: 'string', default: 'Unknown' },
        desc: { type: 'string', default: 'No data available.' }
    }
});

// 8. PROCEDURAL ASTEROID BELT
AFRAME.registerComponent('asteroid-belt', {
    schema: {
        innerRadius: { type: 'number', default: 42 },
        outerRadius: { type: 'number', default: 49 },
        count: { type: 'number', default: 600 }
    },
    init: function () {
        for (let i = 0; i < this.data.count; i++) {
            let asteroid = document.createElement('a-entity');
            let distance = this.data.innerRadius + Math.random() * (this.data.outerRadius - this.data.innerRadius);
            let angle = Math.random() * Math.PI * 2;
            let yPos = (Math.random() - 0.5) * 3.0;
            let size = Math.random() * 0.3 + 0.05;

            asteroid.setAttribute('geometry', { primitive: 'dodecahedron', radius: size });
            asteroid.setAttribute('material', { color: '#888888', roughness: 0.9, metalness: 0.1, src: '#moon-texture' });
            asteroid.setAttribute('position', `0 ${yPos} 0`);
            asteroid.setAttribute('orbit', {
                semiMajorAxis: distance, eccentricity: Math.random() * 0.05, period: 15 + (Math.random() * 20), startAngle: angle
            });
            asteroid.setAttribute('self-rotate', { speed: Math.random() * 2 });
            this.el.appendChild(asteroid);
        }
    }
});

// Listener for the HTML Slider to update the global speed
document.addEventListener('DOMContentLoaded', () => {
    const slider = document.getElementById('speed-slider');
    const display = document.getElementById('speed-display');
    if (slider && display) {
        slider.addEventListener('input', (e) => {
            window.SolarSystem.speed = parseFloat(e.target.value);
            display.innerText = window.SolarSystem.speed.toFixed(1) + 'x';
        });
    }
});