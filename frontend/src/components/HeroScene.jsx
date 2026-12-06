
import {
  Component,
  Suspense,
  useEffect,
  useRef,
  useState,
} from "react";

import {
  Canvas,
  useFrame,
} from "@react-three/fiber";

import {
  Float,
  RoundedBox,
  ContactShadows,
} from "@react-three/drei";

import {
  ReceiptText,
  CheckCircle2,
  TrendingUp,
} from "lucide-react";

import * as THREE from "three";

/* =========================================
   BILLBUDDY — 3D EDITORIAL HERO SCENE
========================================= */

const COLORS = {
  charcoal: "#24211e",
  dark: "#1c1917",
  terracotta: "#c76d3a",
  sand: "#d7bfa6",
  cream: "#f3ebdd",
  grey: "#82786f",
  green: "#8bb69a",
};

/* =========================================
   CANVAS TEXTURE
========================================= */

function useCanvasTexture(draw, width, height) {
  const [texture, setTexture] = useState(null);

  useEffect(() => {
    const canvas =
      document.createElement("canvas");

    canvas.width = width;
    canvas.height = height;

    const context = canvas.getContext("2d");

    if (!context) return;

    draw(context, width, height);

    const nextTexture =
      new THREE.CanvasTexture(canvas);

    nextTexture.colorSpace =
      THREE.SRGBColorSpace;

    nextTexture.anisotropy = 8;

    setTexture(nextTexture);

    return () => {
      nextTexture.dispose();
    };
  }, [draw, width, height]);

  return texture;
}

/* =========================================
   INVOICE TEXTURE
========================================= */

function drawInvoice(ctx, width, height) {
  ctx.fillStyle = COLORS.cream;
  ctx.fillRect(0, 0, width, height);

  // Brand name

  ctx.fillStyle = COLORS.charcoal;
  ctx.font = "42px Georgia";
  ctx.fillText("BillBuddy.", 60, 85);

  // Invoice title

  ctx.font = "92px Georgia";
  ctx.fillText("Invoice", 60, 195);

  ctx.fillStyle = COLORS.grey;
  ctx.font = "23px Arial";
  ctx.fillText("INV-2026-001", 64, 235);

  // Divider

  ctx.strokeStyle = COLORS.sand;
  ctx.lineWidth = 3;

  ctx.beginPath();
  ctx.moveTo(60, 275);
  ctx.lineTo(width - 60, 275);
  ctx.stroke();

  // Customer information

  ctx.fillStyle = COLORS.grey;
  ctx.font = "20px Arial";
  ctx.fillText("BILLED TO", 60, 325);

  ctx.fillStyle = COLORS.charcoal;
  ctx.font = "bold 28px Arial";
  ctx.fillText("Studio North", 60, 370);

  ctx.fillStyle = COLORS.grey;
  ctx.font = "22px Arial";
  ctx.fillText("Creative Services", 60, 405);

  // Invoice table header

  ctx.fillStyle = COLORS.charcoal;
  ctx.fillRect(
    60,
    460,
    width - 120,
    60
  );

  ctx.fillStyle = COLORS.cream;
  ctx.font = "bold 20px Arial";

  ctx.fillText("DESCRIPTION", 80, 497);

  ctx.textAlign = "right";
  ctx.fillText(
    "AMOUNT",
    width - 80,
    497
  );

  ctx.textAlign = "left";

  // Invoice items

  const items = [
    ["Brand Strategy", "₹12,000"],
    ["Visual Design", "₹8,500"],
    ["Consultation", "₹4,000"],
  ];

  items.forEach(([name, amount], index) => {
    const y = 580 + index * 90;

    ctx.fillStyle = COLORS.charcoal;
    ctx.font = "25px Arial";
    ctx.fillText(name, 65, y);

    ctx.textAlign = "right";
    ctx.fillText(amount, width - 65, y);
    ctx.textAlign = "left";

    ctx.strokeStyle = COLORS.sand;
    ctx.lineWidth = 2;

    ctx.beginPath();
    ctx.moveTo(60, y + 28);
    ctx.lineTo(width - 60, y + 28);
    ctx.stroke();
  });

  // Total

  ctx.fillStyle = COLORS.grey;
  ctx.font = "bold 22px Arial";
  ctx.fillText("TOTAL AMOUNT", 60, 930);

  ctx.fillStyle = COLORS.charcoal;
  ctx.font = "bold 58px Arial";

  ctx.textAlign = "right";
  ctx.fillText(
    "₹24,500",
    width - 60,
    1005
  );

  ctx.textAlign = "left";

  // Footer

  ctx.fillStyle = COLORS.terracotta;
  ctx.fillRect(60, 1060, 90, 7);

  ctx.fillStyle = COLORS.grey;
  ctx.font = "20px Arial";
  ctx.fillText(
    "Thank you for your business.",
    60,
    1120
  );
}

/* =========================================
   REVENUE CARD TEXTURE
========================================= */

function drawRevenue(ctx, width, height) {
  ctx.fillStyle = COLORS.terracotta;
  ctx.fillRect(0, 0, width, height);

  ctx.fillStyle = COLORS.charcoal;
  ctx.font = "bold 25px Arial";
  ctx.fillText("TOTAL REVENUE", 45, 65);

  ctx.font = "bold 68px Arial";
  ctx.fillText("₹48,500", 40, 155);

  ctx.font = "24px Arial";
  ctx.fillText("Business overview", 45, 200);

  const bars = [
    55, 90, 75, 120, 105, 155, 185,
  ];

  bars.forEach((bar, index) => {
    ctx.fillStyle =
      index === bars.length - 1
        ? COLORS.cream
        : "rgba(243,235,221,0.55)";

    ctx.fillRect(
      48 + index * 80,
      height - 45 - bar,
      48,
      bar
    );
  });
}

/* =========================================
   PAYMENT CARD TEXTURE
========================================= */

function drawPayment(ctx, width, height) {
  ctx.fillStyle = COLORS.charcoal;
  ctx.fillRect(0, 0, width, height);

  // Confirmation circle

  ctx.fillStyle = COLORS.green;

  ctx.beginPath();
  ctx.arc(
    105,
    height / 2,
    48,
    0,
    Math.PI * 2
  );
  ctx.fill();

  // Check mark

  ctx.strokeStyle = COLORS.charcoal;
  ctx.lineWidth = 9;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";

  ctx.beginPath();
  ctx.moveTo(83, height / 2);
  ctx.lineTo(100, height / 2 + 17);
  ctx.lineTo(130, height / 2 - 20);
  ctx.stroke();

  // Text

  ctx.fillStyle = COLORS.cream;
  ctx.font = "bold 38px Arial";
  ctx.fillText(
    "Payment",
    185,
    height / 2 - 5
  );

  ctx.fillStyle = COLORS.green;
  ctx.font = "30px Arial";
  ctx.fillText(
    "Received",
    185,
    height / 2 + 42
  );
}

/* =========================================
   REUSABLE 3D CARD
========================================= */

function SceneCard({
  width,
  height,
  depth = 0.06,
  color,
  texture,
  position = [0, 0, 0],
  rotation = [0, 0, 0],
}) {
  return (
    <group
      position={position}
      rotation={rotation}
    >
      <RoundedBox
        args={[width, height, depth]}
        radius={0.045}
        smoothness={4}
        castShadow
        receiveShadow
      >
        <meshStandardMaterial
          color={color}
          roughness={0.65}
          metalness={0.04}
        />
      </RoundedBox>

      {texture && (
        <mesh
          position={[
            0,
            0,
            depth / 2 + 0.003,
          ]}
        >
          <planeGeometry
            args={[
              width - 0.08,
              height - 0.08,
            ]}
          />

          <meshBasicMaterial
            map={texture}
            toneMapped={false}
          />
        </mesh>
      )}
    </group>
  );
}

/* =========================================
   MAIN FLOATING INVOICE
========================================= */

function FloatingInvoice({ reducedMotion }) {
  const texture = useCanvasTexture(
    drawInvoice,
    850,
    1200
  );

  return (
    <Float
      speed={reducedMotion ? 0 : 1.5}
      rotationIntensity={
        reducedMotion ? 0 : 0.15
      }
      floatIntensity={
        reducedMotion ? 0 : 0.45
      }
    >
      <group
        position={[-0.25, 0.1, 0]}
        rotation={[0.03, -0.18, 0.12]}
      >
        {/* Layered paper sheets */}

        <SceneCard
          width={2.25}
          height={3.15}
          color={COLORS.grey}
          position={[0.13, -0.1, -0.16]}
          rotation={[0, 0, -0.05]}
        />

        <SceneCard
          width={2.25}
          height={3.15}
          color={COLORS.sand}
          position={[0.06, -0.05, -0.08]}
          rotation={[0, 0, -0.025]}
        />

        {/* Main invoice */}

        <SceneCard
          width={2.25}
          height={3.15}
          depth={0.075}
          color={COLORS.cream}
          texture={texture}
        />
      </group>
    </Float>
  );
}

/* =========================================
   FLOATING REVENUE CARD
========================================= */

function RevenueCard({ reducedMotion }) {
  const texture = useCanvasTexture(
    drawRevenue,
    640,
    420
  );

  return (
    <Float
      speed={reducedMotion ? 0 : 1.8}
      rotationIntensity={
        reducedMotion ? 0 : 0.2
      }
      floatIntensity={
        reducedMotion ? 0 : 0.35
      }
    >
      <SceneCard
        width={1.65}
        height={1.1}
        depth={0.1}
        color={COLORS.terracotta}
        texture={texture}
        position={[1.35, 0.85, 0.65]}
        rotation={[0.03, -0.2, -0.13]}
      />
    </Float>
  );
}

/* =========================================
   FLOATING PAYMENT CARD
========================================= */

function PaymentCard({ reducedMotion }) {
  const texture = useCanvasTexture(
    drawPayment,
    640,
    280
  );

  return (
    <Float
      speed={reducedMotion ? 0 : 1.35}
      rotationIntensity={
        reducedMotion ? 0 : 0.15
      }
      floatIntensity={
        reducedMotion ? 0 : 0.3
      }
    >
      <SceneCard
        width={1.65}
        height={0.75}
        depth={0.09}
        color={COLORS.charcoal}
        texture={texture}
        position={[-1.45, -0.85, 0.65]}
        rotation={[0.02, 0.15, 0.1]}
      />
    </Float>
  );
}

/* =========================================
   FLOATING CURRENCY TOKEN
========================================= */

function drawCurrency(ctx, width, height) {
  ctx.fillStyle = COLORS.terracotta;
  ctx.fillRect(0, 0, width, height);

  ctx.fillStyle = COLORS.charcoal;
  ctx.font = "bold 160px Arial";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";

  ctx.fillText(
    "₹",
    width / 2,
    height / 2 + 8
  );
}

function CurrencyToken({ reducedMotion }) {
  const tokenRef = useRef(null);

  const texture = useCanvasTexture(
    drawCurrency,
    256,
    256
  );

  useFrame((state, delta) => {
    if (
      !tokenRef.current ||
      reducedMotion
    ) {
      return;
    }

    tokenRef.current.rotation.y +=
      delta * 0.45;
  });

  return (
    <Float
      speed={reducedMotion ? 0 : 1.8}
      floatIntensity={
        reducedMotion ? 0 : 0.5
      }
      rotationIntensity={0}
    >
      <group
        ref={tokenRef}
        position={[1.45, -1.1, 0.35]}
        rotation={[0.1, 0.2, -0.1]}
      >
        <mesh
          rotation={[Math.PI / 2, 0, 0]}
          castShadow
        >
          <cylinderGeometry
            args={[0.3, 0.3, 0.09, 64]}
          />

          <meshStandardMaterial
            color={COLORS.terracotta}
            metalness={0.25}
            roughness={0.4}
          />
        </mesh>

        {texture && (
          <>
            <mesh position={[0, 0, 0.048]}>
              <circleGeometry
                args={[0.27, 64]}
              />

              <meshBasicMaterial
                map={texture}
                toneMapped={false}
              />
            </mesh>

            <mesh
              position={[0, 0, -0.048]}
              rotation={[0, Math.PI, 0]}
            >
              <circleGeometry
                args={[0.27, 64]}
              />

              <meshBasicMaterial
                map={texture}
                toneMapped={false}
              />
            </mesh>
          </>
        )}
      </group>
    </Float>
  );
}

/* =========================================
   DECORATIVE ORBIT RINGS
========================================= */

function OrbitRings() {
  return (
    <group
      position={[0, -1.8, -0.2]}
      rotation={[Math.PI / 2, 0, 0]}
    >
      {[1.8, 2.2, 2.6].map(
        (radius, index) => (
          <mesh key={radius}>
            <torusGeometry
              args={[
                radius,
                0.007,
                8,
                100,
              ]}
            />

            <meshBasicMaterial
              color={COLORS.sand}
              transparent
              opacity={0.15 - index * 0.035}
            />
          </mesh>
        )
      )}
    </group>
  );
}

/* =========================================
   DECORATIVE FLOATING PARTICLES
========================================= */

const particlePositions = [
  [-2.1, 1.4, -0.5],
  [2.1, 0.1, -0.4],
  [-1.8, -1.6, -0.2],
  [0.9, 1.8, -0.7],
  [2.2, -1.4, -0.5],
];

function DecorativeParticles({
  reducedMotion,
}) {
  return (
    <>
      {particlePositions.map(
        (position, index) => (
          <Float
            key={index}
            speed={
              reducedMotion
                ? 0
                : 0.8 + index * 0.2
            }
            floatIntensity={
              reducedMotion ? 0 : 0.3
            }
            rotationIntensity={0}
          >
            <mesh position={position}>
              <sphereGeometry
                args={[
                  index % 2 === 0
                    ? 0.035
                    : 0.025,
                  12,
                  12,
                ]}
              />

              <meshBasicMaterial
                color={
                  index % 2 === 0
                    ? COLORS.terracotta
                    : COLORS.sand
                }
                transparent
                opacity={0.65}
              />
            </mesh>
          </Float>
        )
      )}
    </>
  );
}

/* =========================================
   CURSOR-RESPONSIVE SCENE
========================================= */

function SceneContent({ reducedMotion }) {
  const groupRef = useRef(null);

  useFrame((state, delta) => {
    if (
      !groupRef.current ||
      reducedMotion
    ) {
      return;
    }

    const targetX =
      state.pointer.y * 0.1;

    const targetY =
      state.pointer.x * 0.16;

    groupRef.current.rotation.x =
      THREE.MathUtils.damp(
        groupRef.current.rotation.x,
        targetX,
        3,
        delta
      );

    groupRef.current.rotation.y =
      THREE.MathUtils.damp(
        groupRef.current.rotation.y,
        targetY,
        3,
        delta
      );
  });

  return (
    <>
      {/* Soft studio lighting */}

      <ambientLight intensity={1.1} />

      <directionalLight
        position={[4, 6, 5]}
        intensity={2}
        color={COLORS.cream}
      />

      <directionalLight
        position={[-4, 2, -3]}
        intensity={1.3}
        color={COLORS.terracotta}
      />

      <pointLight
        position={[0, -2, 3]}
        intensity={4}
        color={COLORS.sand}
        distance={8}
      />

      {/* Main 3D composition */}

      <group ref={groupRef}>
        <FloatingInvoice
          reducedMotion={reducedMotion}
        />

        <RevenueCard
          reducedMotion={reducedMotion}
        />

        <PaymentCard
          reducedMotion={reducedMotion}
        />

        <CurrencyToken
          reducedMotion={reducedMotion}
        />

        <OrbitRings />

        <DecorativeParticles
          reducedMotion={reducedMotion}
        />
      </group>

      {/* Ground shadow */}

      <ContactShadows
        position={[0, -1.85, 0]}
        opacity={0.35}
        scale={7}
        blur={2.8}
        far={4}
        resolution={256}
        frames={reducedMotion ? 1 : Infinity}
        color="#100e0c"
      />
    </>
  );
}

/* =========================================
   STATIC FALLBACK

   Used when WebGL is unavailable.
========================================= */

function StaticHero() {
  return (
    <div
      className="
        relative flex items-center
        justify-center w-full h-full
        overflow-hidden
      "
      aria-hidden="true"
    >
      {/* Main invoice */}

      <div
        className="
          relative w-[58%] max-w-[270px]
          rotate-[-8deg] rounded-lg
          bg-[var(--cream)]
          text-[var(--charcoal)]
          p-6 shadow-2xl
        "
      >
        <div className="flex items-center gap-2">
          <ReceiptText
            size={19}
            className="text-[var(--terracotta)]"
          />

          <span className="font-editorial text-xl">
            BillBuddy.
          </span>
        </div>

        <h3 className="font-editorial text-5xl mt-5">
          Invoice
        </h3>

        <p className="text-xs opacity-60 mt-2">
          INV-2026-001
        </p>

        <div className="border-t border-[#d7bfa6] my-5" />

        <p className="text-[10px] uppercase tracking-wider">
          Billed to
        </p>

        <p className="font-medium mt-1">
          Studio North
        </p>

        <div className="space-y-4 mt-6">
          {[90, 70, 80].map((width) => (
            <div
              key={width}
              className="h-2 rounded bg-[#d7bfa6]"
              style={{ width: `${width}%` }}
            />
          ))}
        </div>

        <div className="border-t border-[#d7bfa6] mt-6 pt-4">
          <p className="text-xs">
            Total amount
          </p>

          <p className="text-2xl font-semibold">
            ₹24,500
          </p>
        </div>
      </div>

      {/* Revenue card */}

      <div
        className="
          absolute right-[5%] top-[15%]
          rotate-[9deg] rounded-xl p-4
          bg-[var(--terracotta)]
          text-[var(--charcoal)]
          shadow-xl
        "
      >
        <TrendingUp size={20} />

        <p className="text-[10px] mt-2">
          Total revenue
        </p>

        <p className="text-xl font-semibold">
          ₹48,500
        </p>
      </div>

      {/* Payment card */}

      <div
        className="
          absolute left-[3%] bottom-[18%]
          -rotate-6 rounded-xl p-4
          bg-[var(--charcoal)]
          border border-[var(--border-light)]
          flex items-center gap-3 shadow-xl
        "
      >
        <CheckCircle2
          size={26}
          className="text-[var(--success)]"
        />

        <div>
          <p className="text-xs">
            Payment
          </p>

          <p className="text-xs text-[var(--success)]">
            Received
          </p>
        </div>
      </div>
    </div>
  );
}

/* =========================================
   WEBGL ERROR BOUNDARY
========================================= */

class SceneErrorBoundary extends Component {
  constructor(props) {
    super(props);

    this.state = {
      hasError: false,
    };
  }

  static getDerivedStateFromError() {
    return {
      hasError: true,
    };
  }

  render() {
    if (this.state.hasError) {
      return <StaticHero />;
    }

    return this.props.children;
  }
}

/* =========================================
   WEBGL SUPPORT CHECK
========================================= */

function supportsWebGL() {
  try {
    const canvas =
      document.createElement("canvas");

    const context =
      canvas.getContext("webgl2");

    if (!context) return false;

    context
      .getExtension("WEBGL_lose_context")
      ?.loseContext();

    return true;
  } catch {
    return false;
  }
}

/* =========================================
   MAIN HERO COMPONENT
========================================= */

export default function HeroScene() {
  const [webGLAvailable, setWebGLAvailable] =
    useState(false);

  const [reducedMotion, setReducedMotion] =
    useState(false);

  const [isMobile, setIsMobile] =
    useState(false);

  useEffect(() => {
    setWebGLAvailable(supportsWebGL());

    const motionQuery = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    );

    const mobileQuery = window.matchMedia(
      "(max-width: 768px)"
    );

    function updatePreferences() {
      setReducedMotion(motionQuery.matches);
      setIsMobile(mobileQuery.matches);
    }

    updatePreferences();

    motionQuery.addEventListener(
      "change",
      updatePreferences
    );

    mobileQuery.addEventListener(
      "change",
      updatePreferences
    );

    return () => {
      motionQuery.removeEventListener(
        "change",
        updatePreferences
      );

      mobileQuery.removeEventListener(
        "change",
        updatePreferences
      );
    };
  }, []);

  return (
    <div
      className="hero-canvas"
      aria-hidden="true"
      style={{
        background:
          "radial-gradient(ellipse at center, rgba(199,109,58,0.10), transparent 70%)",
      }}
    >
      {!webGLAvailable ||
      isMobile ||
      reducedMotion ? (
        <StaticHero />
      ) : (
        <SceneErrorBoundary>
          <Suspense fallback={<StaticHero />}>
            <Canvas
              dpr={[1, 1.5]}
              camera={{
                position: [0, 0.3, 8.5],
                fov: 40,
                near: 0.1,
                far: 100,
              }}
              gl={{
                alpha: true,
                antialias: true,
                powerPreference: "high-performance",
              }}
              fallback={<StaticHero />}
              style={{
                width: "100%",
                height: "100%",
              }}
            >
              <SceneContent
                reducedMotion={reducedMotion}
              />
            </Canvas>
          </Suspense>
        </SceneErrorBoundary>
      )}
    </div>
  );
}
