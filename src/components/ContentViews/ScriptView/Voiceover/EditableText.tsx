
import React, { useEffect, useRef, useState } from "react";

interface EditableTextProps {
    value: string;
    onSave: (value: string) => void | Promise<void>;
    placeholder?: string;
    multiline?: boolean;
    className?: string;
    style?: React.CSSProperties;
}

const EditableText: React.FC<EditableTextProps> = ({
    value,
    onSave,
    placeholder = "Double-click to edit",
    multiline = false,
    className,
    style,
}) => {
    const [editing, setEditing] = useState(false);
    const [draft, setDraft] = useState(value);
    const inputRef = useRef<HTMLInputElement | HTMLTextAreaElement>(null);

    useEffect(() => {
        if (!editing) {
            setDraft(value);
        }
    }, [value, editing]);

    useEffect(() => {
        if (editing) {
            inputRef.current?.focus();

            if (inputRef.current instanceof HTMLInputElement) {
                inputRef.current.select();
            }
        }
    }, [editing]);

    const save = async () => {
        setEditing(false);

        if (draft !== value) {
            await onSave(draft);
        }
    };

    const cancel = () => {
        setDraft(value);
        setEditing(false);
    };

    const handleKeyDown = (
        event: React.KeyboardEvent<HTMLInputElement | HTMLTextAreaElement>
    ) => {
        if (event.key === "Escape") {
            event.preventDefault();
            cancel();
        }

        if (event.key === "Enter" && (!multiline || event.ctrlKey)) {
            event.preventDefault();
            void save();
            inputRef.current?.blur();
        }
    };

    if (editing) {
        const commonProps = {
            ref: inputRef as React.Ref<HTMLInputElement & HTMLTextAreaElement>,
            value: draft,
            onChange: (
                event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>
            ) => setDraft(event.target.value),
            onBlur: () => void save(),
            onKeyDown: handleKeyDown,
            placeholder,
            className: "form-control form-control-sm",
            style: {
                width: "100%",
                ...style,
            },
        };

        return multiline ? (
            <textarea
                {...commonProps}
                ref={inputRef as React.Ref<HTMLTextAreaElement>}
                rows={10}
            />
        ) : (
            <input
                {...commonProps}
                ref={inputRef as React.Ref<HTMLInputElement>}
                type="text"
            />
        );
    }

    return (
        <span
            className={className}
            style={{
                cursor: "text",
                whiteSpace: multiline ? "pre-wrap" : undefined,
                ...style,
            }}
            onDoubleClick={() => setEditing(true)}
            title="Double-click to edit"
        >
            {value || (
                <span className="text-muted">{placeholder}</span>
            )}
        </span>
    );
};

export default EditableText;
