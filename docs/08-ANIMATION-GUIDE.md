# RESILIENT E-COMMERCE - ANIMATION MODERNIZATION GUIDE

**Date:** October 29, 2025  
**Phase:** 0 - Planning  
**Migration:** CSS Keyframes → Framer Motion 11.5+

---

## Why Framer Motion?

### Current State (Prototype)
- ❌ Inline CSS keyframe animations
- ❌ Manual timing management
- ❌ No gesture support
- ❌ Limited scroll animations
- ❌ Difficult to maintain

### Future State (Framer Motion)
- ✅ Declarative React API
- ✅ Spring physics for natural motion
- ✅ Gesture handling (hover, tap, drag)
- ✅ Scroll-triggered animations
- ✅ Layout animations
- ✅ TypeScript support
- ✅ Performance optimized (GPU-accelerated)
- ✅ ~30KB gzipped (tree-shakeable)

---

## Installation

```bash
cd client
npm install framer-motion@11.5.4
```

---

## Migration Patterns

### 1. Intro Screen Animation

**OLD (CSS Keyframes):**
```jsx
<h1 
  className="text-8xl font-black" 
  style={{
    animation: 'slideUp 1.2s cubic-bezier(0.16, 1, 0.3, 1)'
  }}
>
  {brandName}
</h1>

<style>{`
  @keyframes slideUp {
    from {
      opacity: 0;
      transform: translateY(60px);
    }
    to {
      opacity: 1;
      transform: translateY(0);
    }
  }
`}</style>
```

**NEW (Framer Motion):**
```tsx
import { motion } from 'framer-motion';

<motion.h1
  className="text-8xl font-black"
  initial={{ opacity: 0, y: 60 }}
  animate={{ opacity: 1, y: 0 }}
  transition={{ 
    duration: 1.2, 
    ease: [0.16, 1, 0.3, 1] 
  }}
>
  {brandName}
</motion.h1>
```

---

### 2. Hero Section Stagger

**NEW (Framer Motion):**
```tsx
import { motion } from 'framer-motion';

const container = {
  hidden: { opacity: 0 },
  show: {
    opacity: 1,
    transition: {
      staggerChildren: 0.15,
    },
  },
};

const item = {
  hidden: { opacity: 0, y: 80 },
  show: { 
    opacity: 1, 
    y: 0,
    transition: {
      duration: 1.4,
      ease: [0.16, 1, 0.3, 1],
    },
  },
};

<motion.div
  variants={container}
  initial="hidden"
  animate="show"
  className="text-center"
>
  <motion.h2 variants={item} className="text-[12rem] font-black">
    {heroTitle}
  </motion.h2>
  <motion.h3 variants={item} className="text-[12rem] font-black">
    {heroSubtitle}
  </motion.h3>
  <motion.p variants={item} className="text-3xl text-gray-300">
    {heroDescription}
  </motion.p>
  <motion.button variants={item} className="bg-white text-black px-12 py-5">
    EXPLORE COLLECTION
  </motion.button>
</motion.div>
```

---

### 3. Product Grid Reveal

**OLD (CSS):**
```jsx
<div 
  style={{ 
    animation: `fadeInUp 0.6s cubic-bezier(0.16, 1, 0.3, 1) ${index * 0.1}s both`
  }}
>
  {/* Product card */}
</div>
```

**NEW (Framer Motion):**
```tsx
import { motion } from 'framer-motion';

<motion.div
  initial={{ opacity: 0, y: 40 }}
  whileInView={{ opacity: 1, y: 0 }}
  viewport={{ once: true, margin: "-100px" }}
  transition={{ 
    duration: 0.6, 
    ease: [0.16, 1, 0.3, 1],
    delay: index * 0.1,
  }}
>
  {/* Product card */}
</motion.div>
```

---

### 4. Product Card Hover

**OLD (CSS):**
```jsx
<img 
  className="transition-all duration-700 group-hover:scale-110"
  src={product.images[0]}
/>
```

**NEW (Framer Motion):**
```tsx
import { motion } from 'framer-motion';

<motion.img
  src={product.images[0]}
  whileHover={{ scale: 1.1 }}
  transition={{ duration: 0.7, ease: [0.16, 1, 0.3, 1] }}
/>
```

---

### 5. Modal Animation

**OLD (CSS):**
```jsx
<div 
  style={{ animation: 'modalIn 0.3s cubic-bezier(0.16, 1, 0.3, 1)' }}
>
  {/* Modal content */}
</div>

<style>{`
  @keyframes modalIn {
    from {
      opacity: 0;
      transform: scale(0.95);
    }
    to {
      opacity: 1;
      transform: scale(1);
    }
  }
`}</style>
```

**NEW (Framer Motion with AnimatePresence):**
```tsx
import { motion, AnimatePresence } from 'framer-motion';

<AnimatePresence>
  {isOpen && (
    <motion.div
      initial={{ opacity: 0, scale: 0.95 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.95 }}
      transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
    >
      {/* Modal content */}
    </motion.div>
  )}
</AnimatePresence>
```

---

### 6. Cart Badge Bounce

**OLD (CSS):**
```jsx
<span style={{ animation: 'bounce 1s ease-in-out' }}>
  {cart.length}
</span>

<style>{`
  @keyframes bounce {
    0%, 100% { transform: translateY(0); }
    50% { transform: translateY(-10px); }
  }
`}</style>
```

**NEW (Framer Motion with Spring):**
```tsx
import { motion } from 'framer-motion';

<motion.span
  key={cart.length} // Re-animate on count change
  initial={{ scale: 0 }}
  animate={{ scale: 1 }}
  transition={{ type: "spring", stiffness: 500, damping: 15 }}
>
  {cart.length}
</motion.span>
```

---

### 7. Scroll-Triggered Parallax

**NEW (Framer Motion):**
```tsx
import { motion, useScroll, useTransform } from 'framer-motion';
import { useRef } from 'react';

function HeroSection() {
  const ref = useRef(null);
  const { scrollYProgress } = useScroll({
    target: ref,
    offset: ["start start", "end start"],
  });
  
  const y = useTransform(scrollYProgress, [0, 1], ["0%", "50%"]);
  const opacity = useTransform(scrollYProgress, [0, 1], [1, 0]);
  
  return (
    <section ref={ref} className="relative h-screen">
      <motion.div style={{ y, opacity }}>
        <h1>TRANSCEND THE ORDINARY</h1>
      </motion.div>
    </section>
  );
}
```

---

### 8. Page Transitions

**NEW (Framer Motion with React Router):**
```tsx
import { motion, AnimatePresence } from 'framer-motion';
import { useLocation, Outlet } from 'react-router-dom';

function AnimatedOutlet() {
  const location = useLocation();
  
  return (
    <AnimatePresence mode="wait">
      <motion.div
        key={location.pathname}
        initial={{ opacity: 0, x: -20 }}
        animate={{ opacity: 1, x: 0 }}
        exit={{ opacity: 0, x: 20 }}
        transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
      >
        <Outlet />
      </motion.div>
    </AnimatePresence>
  );
}
```

---

### 9. Button Interactions

**NEW (Framer Motion):**
```tsx
import { motion } from 'framer-motion';

<motion.button
  className="bg-white text-black px-12 py-5"
  whileHover={{ scale: 1.05 }}
  whileTap={{ scale: 0.95 }}
  transition={{ type: "spring", stiffness: 400, damping: 17 }}
>
  ADD TO CART
</motion.button>
```

---

### 10. Loading Spinner

**NEW (Framer Motion):**
```tsx
import { motion } from 'framer-motion';

function Spinner() {
  return (
    <motion.div
      className="w-12 h-12 border-4 border-white border-t-transparent rounded-full"
      animate={{ rotate: 360 }}
      transition={{ duration: 1, repeat: Infinity, ease: "linear" }}
    />
  );
}
```

---

## Advanced Patterns

### 1. Gesture-Based Carousel

```tsx
import { motion, useMotionValue, useTransform, animate } from 'framer-motion';
import { useState } from 'react';

function ProductCarousel({ images }: { images: string[] }) {
  const [currentIndex, setCurrentIndex] = useState(0);
  const x = useMotionValue(0);
  
  const handleDragEnd = (event: any, info: any) => {
    const offset = info.offset.x;
    const velocity = info.velocity.x;
    
    if (offset > 100 || velocity > 500) {
      // Swipe right
      setCurrentIndex(Math.max(0, currentIndex - 1));
    } else if (offset < -100 || velocity < -500) {
      // Swipe left
      setCurrentIndex(Math.min(images.length - 1, currentIndex + 1));
    }
  };
  
  return (
    <div className="overflow-hidden">
      <motion.div
        drag="x"
        dragConstraints={{ left: 0, right: 0 }}
        onDragEnd={handleDragEnd}
        animate={{ x: -currentIndex * 100 + '%' }}
        transition={{ type: "spring", stiffness: 300, damping: 30 }}
        className="flex"
      >
        {images.map((image, i) => (
          <motion.img
            key={i}
            src={image}
            className="w-full flex-shrink-0"
          />
        ))}
      </motion.div>
    </div>
  );
}
```

---

### 2. Scroll Progress Indicator

```tsx
import { motion, useScroll } from 'framer-motion';

function ScrollProgress() {
  const { scrollYProgress } = useScroll();
  
  return (
    <motion.div
      className="fixed top-0 left-0 right-0 h-1 bg-white origin-left z-50"
      style={{ scaleX: scrollYProgress }}
    />
  );
}
```

---

### 3. Staggered List Animation

```tsx
import { motion } from 'framer-motion';

const container = {
  hidden: { opacity: 0 },
  show: {
    opacity: 1,
    transition: {
      staggerChildren: 0.1,
    },
  },
};

const item = {
  hidden: { opacity: 0, x: -20 },
  show: { opacity: 1, x: 0 },
};

function OrderList({ orders }: { orders: Order[] }) {
  return (
    <motion.ul
      variants={container}
      initial="hidden"
      animate="show"
    >
      {orders.map((order) => (
        <motion.li key={order.id} variants={item}>
          {order.orderNumber}
        </motion.li>
      ))}
    </motion.ul>
  );
}
```

---

### 4. Layout Animations (Shared Layout)

```tsx
import { motion, AnimatePresence } from 'framer-motion';
import { useState } from 'react';

function ProductGallery({ images }: { images: string[] }) {
  const [selectedId, setSelectedId] = useState<number | null>(null);
  
  return (
    <>
      <div className="grid grid-cols-3 gap-4">
        {images.map((image, i) => (
          <motion.img
            key={i}
            layoutId={`image-${i}`}
            src={image}
            onClick={() => setSelectedId(i)}
            className="cursor-pointer"
          />
        ))}
      </div>
      
      <AnimatePresence>
        {selectedId !== null && (
          <motion.div
            className="fixed inset-0 bg-black/90 z-50 flex items-center justify-center"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setSelectedId(null)}
          >
            <motion.img
              layoutId={`image-${selectedId}`}
              src={images[selectedId]}
              className="max-w-4xl"
            />
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
```

---

### 5. Notification Toast Animation

```tsx
import { motion, AnimatePresence } from 'framer-motion';
import { useEffect, useState } from 'react';

interface ToastProps {
  message: string;
  duration?: number;
}

function Toast({ message, duration = 3000 }: ToastProps) {
  const [isVisible, setIsVisible] = useState(true);
  
  useEffect(() => {
    const timer = setTimeout(() => setIsVisible(false), duration);
    return () => clearTimeout(timer);
  }, [duration]);
  
  return (
    <AnimatePresence>
      {isVisible && (
        <motion.div
          initial={{ opacity: 0, y: 50, scale: 0.3 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, scale: 0.5, transition: { duration: 0.2 } }}
          className="fixed bottom-4 right-4 bg-white text-black px-6 py-4 rounded-lg shadow-lg"
        >
          {message}
        </motion.div>
      )}
    </AnimatePresence>
  );
}
```

---

## Performance Best Practices

### 1. Use `transform` and `opacity` Only
```tsx
// ✅ Good (GPU-accelerated)
<motion.div animate={{ x: 100, opacity: 0.5 }} />

// ❌ Bad (triggers layout reflow)
<motion.div animate={{ width: 100, height: 100 }} />
```

### 2. Use `whileInView` for Scroll Animations
```tsx
// ✅ Good (only animates when in viewport)
<motion.div
  initial={{ opacity: 0 }}
  whileInView={{ opacity: 1 }}
  viewport={{ once: true }}
/>

// ❌ Bad (animates immediately, even if off-screen)
<motion.div
  initial={{ opacity: 0 }}
  animate={{ opacity: 1 }}
/>
```

### 3. Reduce Motion for Accessibility
```tsx
import { useReducedMotion } from 'framer-motion';

function AnimatedComponent() {
  const shouldReduceMotion = useReducedMotion();
  
  return (
    <motion.div
      animate={{ x: shouldReduceMotion ? 0 : 100 }}
      transition={{ duration: shouldReduceMotion ? 0 : 0.5 }}
    />
  );
}
```

### 4. Lazy Load Framer Motion
```tsx
import { lazy, Suspense } from 'react';

const MotionDiv = lazy(() => 
  import('framer-motion').then(mod => ({ default: mod.motion.div }))
);

function Component() {
  return (
    <Suspense fallback={<div>Loading...</div>}>
      <MotionDiv animate={{ x: 100 }} />
    </Suspense>
  );
}
```

---

## Animation Variants Library

### Create Reusable Variants
```typescript
// client/src/utils/animations.ts
export const fadeInUp = {
  hidden: { opacity: 0, y: 40 },
  show: { 
    opacity: 1, 
    y: 0,
    transition: {
      duration: 0.6,
      ease: [0.16, 1, 0.3, 1],
    },
  },
};

export const staggerContainer = {
  hidden: { opacity: 0 },
  show: {
    opacity: 1,
    transition: {
      staggerChildren: 0.1,
    },
  },
};

export const scaleIn = {
  hidden: { opacity: 0, scale: 0.8 },
  show: { 
    opacity: 1, 
    scale: 1,
    transition: {
      type: "spring",
      stiffness: 300,
      damping: 20,
    },
  },
};

export const slideInFromLeft = {
  hidden: { opacity: 0, x: -50 },
  show: { 
    opacity: 1, 
    x: 0,
    transition: {
      duration: 0.5,
      ease: [0.16, 1, 0.3, 1],
    },
  },
};
```

### Usage
```tsx
import { motion } from 'framer-motion';
import { fadeInUp, staggerContainer } from '@/utils/animations';

<motion.div variants={staggerContainer} initial="hidden" animate="show">
  <motion.h1 variants={fadeInUp}>Title</motion.h1>
  <motion.p variants={fadeInUp}>Description</motion.p>
</motion.div>
```

---

## Easing Functions

### Custom Cubic Bezier (Matching Prototype)
```typescript
// Prototype easing: cubic-bezier(0.16, 1, 0.3, 1)
const customEase = [0.16, 1, 0.3, 1];

<motion.div
  animate={{ x: 100 }}
  transition={{ duration: 1.2, ease: customEase }}
/>
```

### Built-in Easings
```typescript
// Linear
transition={{ ease: "linear" }}

// EaseIn, EaseOut, EaseInOut
transition={{ ease: "easeIn" }}

// Anticipate (overshoots then settles)
transition={{ ease: "anticipate" }}

// Backout (goes past target then returns)
transition={{ ease: "backOut" }}
```

---

## Testing Animations

### Disable Animations in Tests
```typescript
// vitest.setup.ts
import { MotionGlobalConfig } from 'framer-motion';

MotionGlobalConfig.skipAnimations = true;
```

### Playwright E2E Tests
```typescript
import { test, expect } from '@playwright/test';

test('product card animates on hover', async ({ page }) => {
  await page.goto('/products');
  
  const productCard = page.locator('.product-card').first();
  const image = productCard.locator('img');
  
  // Get initial transform
  const initialTransform = await image.evaluate(el => 
    window.getComputedStyle(el).transform
  );
  
  // Hover
  await productCard.hover();
  await page.waitForTimeout(500); // Wait for animation
  
  // Get final transform
  const finalTransform = await image.evaluate(el => 
    window.getComputedStyle(el).transform
  );
  
  // Should be different (scaled)
  expect(initialTransform).not.toBe(finalTransform);
});
```

---

## Migration Checklist

### Phase 1: Setup
- [ ] Install framer-motion
- [ ] Create animation variants library
- [ ] Set up reduced motion support

### Phase 2: Core Animations
- [ ] Intro screen (slideUp)
- [ ] Hero section (stagger)
- [ ] Product grid (fadeInUp)
- [ ] Product cards (hover scale)
- [ ] Modal (scale + fade)

### Phase 3: Interactive
- [ ] Button interactions (whileHover, whileTap)
- [ ] Cart badge (spring)
- [ ] Navigation (slide)
- [ ] Carousel (drag)

### Phase 4: Advanced
- [ ] Page transitions (AnimatePresence)
- [ ] Scroll parallax (useScroll)
- [ ] Layout animations (layoutId)
- [ ] Toast notifications

### Phase 5: Optimization
- [ ] Remove unused CSS keyframes
- [ ] Test performance (Lighthouse)
- [ ] Add reduced motion support
- [ ] Test on mobile devices

---

## Resources

- **Docs:** https://www.framer.com/motion/
- **Examples:** https://www.framer.com/motion/examples/
- **Easing:** https://easings.net/
- **Spring Calculator:** https://www.react-spring.dev/docs/utilities/spring-calculator

---

## Next Steps

1. ✅ Animation guide created
2. ⏭️ Install framer-motion in Phase 1
3. ⏭️ Migrate intro screen animation
4. ⏭️ Migrate hero section animation
5. ⏭️ Migrate product grid animation
