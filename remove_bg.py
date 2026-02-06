from PIL import Image
import os
import sys

def remove_white_bg(input_path, output_path, tolerance=200):
    try:
        img = Image.open(input_path)
        img = img.convert("RGBA")
        datas = img.getdata()

        newData = []
        for item in datas:
            # Check if pixel is white or light gray (checkerboard)
            # Standard checkerboard is often white and #ccc or #e6e6e6
            r, g, b, *a = item
            
            # Filter out White (255,255,255)
            # Filter out Light Grays (> 200, 200, 200)
            if r > 200 and g > 200 and b > 200:
                newData.append((255, 255, 255, 0)) # Transparent
            else:
                newData.append(item)

        img.putdata(newData)
        img.save(output_path, "PNG")
        print(f"Processed {input_path} -> {output_path}")
    except Exception as e:
        print(f"Error processing {input_path}: {e}")

if __name__ == "__main__":
    if len(sys.argv) < 3:
        print("Usage: python remove_bg.py <input_file> <output_file>")
    else:
        remove_white_bg(sys.argv[1], sys.argv[2])
