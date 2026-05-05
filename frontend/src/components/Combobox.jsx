import { useState, useRef, useEffect } from 'react';

export function Combobox({ value, onChange, onInputChange, items, placeholder, autoFocus, maxLength = 80, limitWidth = 700, variant = 'huge' }) {
    const [isOpen, setIsOpen] = useState(false);
    const [focusedIndex, setFocusedIndex] = useState(-1);
    const [width, setWidth] = useState(0);
    const inputRef = useRef(null);
    const listRef = useRef(null);
    const containerRef = useRef(null);
    const placeholderSpanRef = useRef(null);
    const valueSpanRef = useRef(null);

    const isHuge = variant === 'huge';

    const getFontSize = (length) => {
        if (!isHuge) return undefined;
        if (length < 12) return '3.5rem';
        if (length < 20) return '2.5rem';
        if (length < 40) return '1.8rem';
        return '1.4rem';
    };

    const currentFontSize = getFontSize((value || '').length);

    // Auto-resize for huge variant
    useEffect(() => {
        if (!isHuge) { setWidth('100%'); return; }
        let newWidth = 50;
        if (placeholderSpanRef.current && valueSpanRef.current) {
            const pWidth = placeholderSpanRef.current.offsetWidth;
            const vWidth = valueSpanRef.current.offsetWidth;
            const calculatedWidth = Math.max(pWidth, vWidth) + 60;
            newWidth = Math.min(calculatedWidth, limitWidth);
        }
        setWidth(newWidth);
    }, [value, placeholder, currentFontSize, limitWidth, isHuge]);

    // Open dropdown when items appear
    useEffect(() => {
        if (items.length > 0) {
            setIsOpen(true);
            setFocusedIndex(-1);
        } else {
            setIsOpen(false);
        }
    }, [items]);

    // Close on outside click
    useEffect(() => {
        const handleClick = (e) => {
            if (containerRef.current && !containerRef.current.contains(e.target)) {
                setIsOpen(false);
            }
        };
        document.addEventListener('mousedown', handleClick);
        return () => document.removeEventListener('mousedown', handleClick);
    }, []);

    // Scroll focused item into view
    useEffect(() => {
        if (focusedIndex >= 0 && listRef.current) {
            const item = listRef.current.children[focusedIndex];
            if (item) item.scrollIntoView({ block: 'nearest' });
        }
    }, [focusedIndex]);

    const handleSelect = (item) => {
        onInputChange(item.name);
        if (onChange) onChange(item.name);
        setIsOpen(false);
        setFocusedIndex(-1);
    };

    const handleKeyDown = (e) => {
        if (!isOpen || items.length === 0) return;
        if (e.key === 'ArrowDown') {
            e.preventDefault();
            setFocusedIndex(prev => Math.min(prev + 1, items.length - 1));
        } else if (e.key === 'ArrowUp') {
            e.preventDefault();
            setFocusedIndex(prev => Math.max(prev - 1, 0));
        } else if (e.key === 'Enter' && focusedIndex >= 0) {
            e.preventDefault();
            handleSelect(items[focusedIndex]);
        } else if (e.key === 'Escape') {
            setIsOpen(false);
        }
    };

    const spanStyle = {
        visibility: 'hidden', position: 'absolute', whiteSpace: 'pre',
        fontFamily: 'inherit', fontSize: currentFontSize, fontWeight: 'inherit',
        letterSpacing: 'inherit',
    };

    return (
        <div ref={containerRef} className="relative" style={{ width: isHuge ? 'auto' : '100%' }}>
            {isHuge && (
                <>
                    <span ref={placeholderSpanRef} style={spanStyle}>{placeholder}</span>
                    <span ref={valueSpanRef} style={spanStyle}>{value}</span>
                </>
            )}

            <input
                ref={inputRef}
                value={value}
                onChange={(e) => onInputChange(e.target.value)}
                onKeyDown={handleKeyDown}
                onFocus={() => { if (items.length > 0) setIsOpen(true); }}
                placeholder={placeholder}
                autoFocus={autoFocus}
                maxLength={maxLength}
                className={isHuge ? 'huge-input' : 'w-full outline-none bg-transparent'}
                style={isHuge ? {
                    fontSize: currentFontSize,
                    width: typeof width === 'number' ? `${width}px` : width,
                    minWidth: '50px',
                    maxWidth: '100%',
                    boxSizing: 'content-box',
                    transition: 'width 0.1s ease-out, font-size 0.2s ease-out',
                    paddingBottom: '10px',
                } : { width: '100%' }}
            />

            {/* Dropdown */}
            {isOpen && items.length > 0 && (
                <div
                    ref={listRef}
                    className="absolute left-0 z-50 mt-3 min-w-[300px] max-w-[600px] max-h-[300px] overflow-auto bg-white/90 backdrop-blur-xl rounded-2xl shadow-[0_20px_50px_rgba(0,0,0,0.12)] ring-1 ring-black/5 p-2"
                    style={{ top: '100%' }}
                >
                    {items.map((item, idx) => (
                        <div
                            key={item.id}
                            onClick={() => handleSelect(item)}
                            onMouseEnter={() => setFocusedIndex(idx)}
                            className={`flex flex-col gap-1 cursor-pointer select-none rounded-xl py-3 px-4 transition-all duration-150 ${
                                focusedIndex === idx ? 'bg-indigo-500 text-white' : 'text-gray-900 hover:bg-gray-100'
                            }`}
                        >
                            <span className={`font-medium text-sm md:text-base leading-tight ${
                                focusedIndex === idx ? 'text-white' : 'text-gray-900'
                            }`}>
                                {item.name}
                            </span>
                            {item.region && (
                                <span className={`text-xs font-medium px-2 py-0.5 rounded-full w-fit ${
                                    focusedIndex === idx
                                        ? 'bg-white/20 text-white'
                                        : 'bg-gray-100 text-gray-500'
                                }`}>
                                    {item.region}
                                </span>
                            )}
                        </div>
                    ))}
                </div>
            )}
        </div>
    );
}
