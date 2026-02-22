import React, { useRef, useEffect, useState } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { useGLTF, OrbitControls } from "@react-three/drei";
import * as THREE from "three";
import { Hands } from "@mediapipe/hands";
import { Camera } from "@mediapipe/camera_utils";
import earth from "./earth.glb";

function Globe({ position, scale, rotation }) {
    const meshRef = useRef();
    const { scene } = useGLTF(earth);

    useFrame(() => {
        if (!meshRef.current) return;
        meshRef.current.position.lerp(new THREE.Vector3(...position), 0.1);
        meshRef.current.scale.lerp(new THREE.Vector3(scale, scale, scale), 0.1);
        meshRef.current.rotation.y += (rotation - meshRef.current.rotation.y) * 0.1;
        meshRef.current.rotation.x += ((rotation / 2) - meshRef.current.rotation.x) * 0.1;
    });

    return <primitive ref={meshRef} object={scene} />;
}

export default function HandGlobe() {
    const videoRef = useRef(null);
    const [position, setPosition] = useState([0, 0, 0]);
    const [scale, setScale] = useState(1);
    const [rotation, setRotation] = useState(0);
    const [dragMode, setDragMode] = useState(false);

    useEffect(() => {
        if (!videoRef.current) return;

        // Kamera ochish
        navigator.mediaDevices.getUserMedia({ video: true }).then(stream => {
            videoRef.current.srcObject = stream;
        }).catch(err => console.error("Kamera ochilmadi:", err));

        const hands = new Hands({
            locateFile: (file) => `https://cdn.jsdelivr.net/npm/@mediapipe/hands/${file}`,
        });

        hands.setOptions({
            maxNumHands: 1,
            modelComplexity: 1,
            minDetectionConfidence: 0.7,
            minTrackingConfidence: 0.7,
        });

        hands.onResults((results) => {
            if (!results.multiHandLandmarks || !results.multiHandLandmarks.length) return;

            const landmarks = results.multiHandLandmarks[0];
            const indexTip = landmarks[8];
            const thumbTip = landmarks[4];
            const middleTip = landmarks[12];

            const mirroredX = 0.5 - (indexTip.x - 0.5);
            if (!dragMode) setPosition([(mirroredX - 0.5) * 6, -(indexTip.y - 0.5) * 6, 0]);

            const distance = Math.hypot(indexTip.x - thumbTip.x, indexTip.y - thumbTip.y);
            setScale(THREE.MathUtils.clamp(distance * 8, 0.5, 3));

            const fistDistance = Math.hypot(indexTip.x - middleTip.x, indexTip.y - middleTip.y);
            setDragMode(fistDistance < 0.05);

            const angle = Math.atan2(landmarks[5].y - landmarks[17].y, landmarks[5].x - landmarks[17].x);
            setRotation(angle * 2);
        });

        const cam = new Camera(videoRef.current, {
            onFrame: async () => {
                try {
                    await hands.send({ image: videoRef.current });
                } catch (e) { }
            },
            width: 640,
            height: 480,
        });

        cam.start();
        return () => { cam.stop(); hands.close(); };
    }, []);

    return (
        <>
            <video ref={videoRef} style={{ display: "none" }} playsInline autoPlay muted />
            <Canvas camera={{ position: [0, 0, 10], fov: 50 }} gl={{ antialias: true }}>
                <ambientLight intensity={0.6} />
                <pointLight position={[10, 10, 10]} intensity={1} />
                <Globe position={position} scale={scale} rotation={rotation} />
                <OrbitControls enableZoom={false} enablePan={false} />
            </Canvas>
        </>
    );
}